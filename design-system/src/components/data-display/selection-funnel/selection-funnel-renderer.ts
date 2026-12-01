import {
	assignPrograms,
	getPoolOffset,
	getPoolRadius,
	getProgramRow,
	getSeatOffset,
	isMiddleColumn,
	pickWinners,
	type ProgramRow,
	WINNER_COUNT,
} from './selection-funnel-layout';
import {
	type Camera,
	clamp01,
	easeInOutCubic,
	getMapScale,
	lerp,
	type Point,
	projectFlat,
	projectGlobe,
	type Viewport,
} from './selection-funnel-projection';
import {
	type DotStyle,
	getDenseDotStyle,
	getDenseVisibility,
	getWorldDotStyle,
	getWorldVisibility,
	INTRO,
	POOL_STEP,
	POOL_TONES,
	STEP_CAMERAS,
	type Tone,
} from './selection-funnel-steps';

export type FunnelDots = { world: number[]; westAfrica: number[] };
// HSL channels per tone, e.g. "40 85% 90%", and of the program wallets: their gradient and the card inside
export type Palette = Record<Tone | 'walletFrom' | 'walletTo' | 'walletCard', string>;

// Dots of one tone and opacity, filled with one path: a few fills per frame instead of one per dot
type DotBucket = { tone: Tone; alpha: number; points: number[] };
// Opacity steps of a bucket, too fine to see
const ALPHA_STEPS = 48;
const TONE_INDEX: Record<Tone, number> = {
	ink: 0,
	accent: 1,
	drawn: 2,
	pool1: 3,
	pool2: 4,
	pool3: 5,
	pool4: 6,
	pool5: 7,
};

export type Scene = {
	world: { lat: Float32Array; lon: Float32Array; flags: Uint8Array };
	dense: { lat: Float32Array; lon: Float32Array; country: Uint8Array; community: Uint8Array };
	// Indices of the dense dots that belong to a community, ordered by community
	pool: number[];
	fontFamily: string;
	// By tone and opacity step, reused every frame instead of collecting dots in new arrays
	buckets: (DotBucket | undefined)[];
	// Who the current draw picks and where they go, worked out once per draw
	drawPlan: { seed: number; winners: number[]; columns: number[] } | null;
	// One program wallet, drawn once per size and colors and stamped along the row
	walletSprite: { key: string; canvas: HTMLCanvasElement } | null;
};

export type FrameState = {
	viewport: Viewport;
	palette: Palette;
	camera: Camera;
	step: number;
	previousStep: number;
	// 0 to 1 from the previous step's dot styles to the current ones
	fade: number;
	// Milliseconds into the globe intro, or null once the map lies flat
	introMs: number | null;
	// 0 to 1, community dots gathering into the pool
	gather: number;
	// 0 to 1, pool moving up to make room for the programs
	lift: number;
	draw: { ms: number; seed: number; visibility: number };
	programsLabel: string;
};

export const createScene = ({ world, westAfrica }: FunnelDots, fontFamily: string): Scene => {
	const worldCount = world.length / 3;
	const denseCount = westAfrica.length / 4;
	const scene: Scene = {
		world: {
			lat: new Float32Array(worldCount),
			lon: new Float32Array(worldCount),
			flags: new Uint8Array(worldCount),
		},
		dense: {
			lat: new Float32Array(denseCount),
			lon: new Float32Array(denseCount),
			country: new Uint8Array(denseCount),
			community: new Uint8Array(denseCount),
		},
		pool: [],
		fontFamily,
		buckets: [],
		drawPlan: null,
		walletSprite: null,
	};
	for (let i = 0; i < worldCount; i++) {
		scene.world.lat[i] = world[i * 3];
		scene.world.lon[i] = world[i * 3 + 1];
		scene.world.flags[i] = world[i * 3 + 2];
	}
	for (let i = 0; i < denseCount; i++) {
		scene.dense.lat[i] = westAfrica[i * 4];
		scene.dense.lon[i] = westAfrica[i * 4 + 1];
		scene.dense.country[i] = westAfrica[i * 4 + 2];
		scene.dense.community[i] = westAfrica[i * 4 + 3];
	}
	scene.pool = Array.from({ length: denseCount }, (_, index) => index)
		.filter((index) => scene.dense.community[index] > 0)
		.sort((a, b) => scene.dense.community[a] - scene.dense.community[b]);

	return scene;
};

const color = (palette: Palette, tone: keyof Palette, alpha = 1) => `hsl(${palette[tone]} / ${alpha})`;

const addDot = (scene: Scene, x: number, y: number, radius: number, tone: Tone, alpha: number) => {
	const step = Math.round(Math.min(1, alpha) * ALPHA_STEPS);
	if (step <= 0 || radius <= 0) {
		return;
	}
	const key = TONE_INDEX[tone] * (ALPHA_STEPS + 1) + step;
	const bucket = (scene.buckets[key] ??= { tone, alpha: step / ALPHA_STEPS, points: [] });
	bucket.points.push(x, y, radius);
};

const fillDots = (ctx: CanvasRenderingContext2D, scene: Scene, palette: Palette) => {
	scene.buckets.forEach((bucket) => {
		if (!bucket || bucket.points.length === 0) {
			return;
		}
		const { points } = bucket;
		ctx.globalAlpha = bucket.alpha;
		ctx.fillStyle = `hsl(${palette[bucket.tone]})`;
		ctx.beginPath();
		for (let i = 0; i < points.length; i += 3) {
			ctx.moveTo(points[i] + points[i + 2], points[i + 1]);
			ctx.arc(points[i], points[i + 1], points[i + 2], 0, Math.PI * 2);
		}
		ctx.fill();
		points.length = 0;
	});
	ctx.globalAlpha = 1;
};

// Crossfades two styles: one dot when the tone stays, two overlapping ones while it changes
const addStyledDot = (
	scene: Scene,
	{ x, y }: Point,
	radius: number,
	from: DotStyle,
	to: DotStyle,
	t: number,
	visibility = 1,
) => {
	const size = radius * lerp(from.size, to.size, t);
	if (from.tone === to.tone) {
		addDot(scene, x, y, size, to.tone, lerp(from.alpha, to.alpha, t) * visibility);

		return;
	}
	addDot(scene, x, y, size, from.tone, from.alpha * (1 - t) * visibility);
	addDot(scene, x, y, size, to.tone, to.alpha * t * visibility);
};

const isOnScreen = ({ x, y }: Point, { width, height }: Viewport, margin: number) =>
	x > -margin && x < width + margin && y > -margin && y < height + margin;

const addWorld = (scene: Scene, frame: FrameState) => {
	const { viewport, camera, step, previousStep, fade, introMs } = frame;
	const visibility = getWorldVisibility(camera.zoom);
	if (visibility <= 0) {
		return;
	}
	const radius = Math.min(5, Math.max(1.1, 0.33 * 2.5 * getMapScale(camera, viewport)));
	const { lat, lon, flags } = scene.world;

	if (introMs === null) {
		for (let i = 0; i < lat.length; i++) {
			const point = projectFlat(lon[i], lat[i], camera, viewport);
			if (isOnScreen(point, viewport, radius)) {
				const from = getWorldDotStyle(previousStep, flags[i], i);
				const to = getWorldDotStyle(step, flags[i], i);
				addStyledDot(scene, point, radius, from, to, fade, visibility);
			}
		}

		return;
	}

	// The globe turns until it faces the map's center, then every dot slides to its place on the flat map
	const spin = Math.min(introMs, INTRO.spinMs);
	// Slows down into the unroll instead of stopping dead
	const spinProgress = 1 - (1 - spin / INTRO.spinMs) ** 2;
	const center = {
		lon: STEP_CAMERAS[0].lon - (INTRO.degreesPerSecond * INTRO.spinMs * (1 - spinProgress)) / 1000,
		lat: INTRO.globeLat,
	};
	const unroll = easeInOutCubic((introMs - INTRO.spinMs) / INTRO.unrollMs);
	const globeRadius = Math.min(viewport.width, viewport.height) * INTRO.globeRadius;
	const appear = easeInOutCubic(introMs / 500);
	for (let i = 0; i < lat.length; i++) {
		const globe = projectGlobe(lon[i], lat[i], center, globeRadius, viewport);
		const flat = projectFlat(lon[i], lat[i], camera, viewport);
		// Dots on the back of the globe only appear as it unrolls
		const depthAlpha = globe.depth > 0 ? 0.35 + 0.65 * globe.depth : 0;
		const alpha = getWorldDotStyle(0, flags[i], i).alpha * lerp(depthAlpha, 1, unroll) * appear;
		addDot(scene, lerp(globe.x, flat.x, unroll), lerp(globe.y, flat.y, unroll), radius, 'ink', alpha);
	}
};

type PoolLayout = { center: Point; radius: number };

const getPoolLayout = (frame: FrameState): PoolLayout => ({
	center: {
		x: frame.viewport.width / 2,
		y: frame.viewport.height * (0.5 - 0.12 * easeInOutCubic(frame.lift)),
	},
	radius: getPoolRadius(frame.viewport),
});

// The dense dots cover a box around West Africa; they fade out towards its inland edges instead of ending in a
// straight line
const DENSE_BOUNDS = { minLat: 3, maxLat: 16, minLon: -18, maxLon: 4 };
const getEdgeFade = (lat: number, lon: number) =>
	clamp01(
		Math.min(lat - DENSE_BOUNDS.minLat, DENSE_BOUNDS.maxLat - lat, lon - DENSE_BOUNDS.minLon, DENSE_BOUNDS.maxLon - lon) /
			2.5,
	);

// Each dot starts a little later than the one before, in community order
const STAGGER = 0.6;
const getGatherProgress = (gather: number, order: number, count: number) =>
	easeInOutCubic(gather * (1 + STAGGER) - (STAGGER * order) / Math.max(count, 1));

const getDenseRadius = (frame: FrameState) =>
	Math.min(7, Math.max(0.8, 0.33 * 0.3 * getMapScale(frame.camera, frame.viewport)));

const addDense = (scene: Scene, frame: FrameState) => {
	const { viewport, camera, step, previousStep, fade } = frame;
	const visibility = getDenseVisibility(camera.zoom);
	if (visibility <= 0) {
		return;
	}
	const radius = getDenseRadius(frame);
	const { lat, lon, country, community } = scene.dense;
	for (let i = 0; i < lat.length; i++) {
		if (community[i] > 0) {
			continue;
		}
		const point = projectFlat(lon[i], lat[i], camera, viewport);
		if (isOnScreen(point, viewport, radius)) {
			const from = getDenseDotStyle(previousStep, country[i], 0);
			const to = getDenseDotStyle(step, country[i], 0);
			addStyledDot(scene, point, radius, from, to, fade, visibility * getEdgeFade(lat[i], lon[i]));
		}
	}
};

type DrawState = {
	flicker: Set<number>;
	// Pool order of each winner → where it lands and how far it has flown
	seats: Map<number, { point: Point; progress: number }>;
	// Of a winner on a wallet, so a few fit side by side
	seatRadius: number;
	dim: number;
	// Column → how far its highlight has faded in
	filled: Map<number, number>;
};

const FLICKER_MS = 1200;
const FLICKER_STEP_MS = 90;
const DIM_MS = 1200;
const FLIGHT_START_MS = 1600;
const FLIGHT_STAGGER_MS = 70;
const FLIGHT_MS = 700;
const FILL_MS = 2600;

const getDrawPlan = (scene: Scene, seed: number) => {
	if (scene.drawPlan?.seed !== seed) {
		const winners = pickWinners(scene.pool.length, WINNER_COUNT, seed);
		scene.drawPlan = { seed, winners, columns: assignPrograms(winners.length, seed) };
	}

	return scene.drawPlan;
};

const getDrawState = (scene: Scene, frame: FrameState, pool: PoolLayout, row: ProgramRow): DrawState => {
	const count = scene.pool.length;
	const { ms, seed, visibility } = frame.draw;
	const state: DrawState = {
		flicker: new Set(),
		seats: new Map(),
		seatRadius: row.width * 0.07,
		dim: 0,
		filled: new Map(),
	};
	if (visibility <= 0 || ms < 0 || count === 0) {
		return state;
	}
	if (ms < FLICKER_MS) {
		const bucket = Math.floor(ms / FLICKER_STEP_MS);
		pickWinners(count, WINNER_COUNT, seed + bucket * 7919).forEach((order) => state.flicker.add(order));

		return state;
	}

	const { winners, columns } = getDrawPlan(scene, seed);
	state.dim = clamp01((ms - DIM_MS) / 300) * visibility;
	winners.forEach((order, winnerIndex) => {
		const column = columns[winnerIndex];
		const sharing = columns.filter((other) => other === column);
		const seatIndex = columns.slice(0, winnerIndex).filter((other) => other === column).length;
		const seatOffset = getSeatOffset(seatIndex, sharing.length, row.width);
		const wallet = row.wallets.find((item) => item.column === column);
		const start = FLIGHT_START_MS + winnerIndex * FLIGHT_STAGGER_MS;
		state.seats.set(order, {
			point: { x: (wallet?.x ?? pool.center.x) + seatOffset.x, y: row.y + seatOffset.y },
			progress: easeInOutCubic((ms - start) / FLIGHT_MS) * visibility,
		});
		if (ms >= FILL_MS) {
			state.filled.set(column, clamp01((ms - FILL_MS) / 300) * visibility);
		}
	});

	return state;
};

// Community dots: on the map until the pool step, then gathered into one cluster, and for the winners on into a program
const addPool = (scene: Scene, frame: FrameState, pool: PoolLayout, drawState: DrawState) => {
	const { viewport, camera, step, previousStep, fade, gather } = frame;
	const visibility = getDenseVisibility(camera.zoom);
	const radius = getDenseRadius(frame);
	const { lat, lon, country, community } = scene.dense;
	const count = scene.pool.length;
	const mapStep = (value: number) => Math.min(value, POOL_STEP - 1);
	const poolSize = Math.max(radius * 1.35, Math.min(7, pool.radius * 0.09));

	scene.pool.forEach((index, order) => {
		const mapPoint = projectFlat(lon[index], lat[index], camera, viewport);
		const mapFrom = getDenseDotStyle(mapStep(previousStep), country[index], community[index]);
		const mapTo = getDenseDotStyle(mapStep(step), country[index], community[index]);
		const progress = getGatherProgress(gather, order, count);
		if (progress <= 0) {
			if (visibility > 0) {
				addStyledDot(scene, mapPoint, radius, mapFrom, mapTo, fade, visibility);
			}

			return;
		}

		const offset = getPoolOffset(order, count, pool.radius);
		const poolStyle: DotStyle = { tone: POOL_TONES[order % POOL_TONES.length], alpha: 1, size: poolSize / radius };
		let point = {
			x: lerp(mapPoint.x, pool.center.x + offset.x, progress),
			y: lerp(mapPoint.y, pool.center.y + offset.y, progress),
		};
		let style: DotStyle = { ...poolStyle, alpha: lerp(1, 0.45, drawState.dim) };
		const seat = drawState.seats.get(order);
		if (seat) {
			point = { x: lerp(point.x, seat.point.x, seat.progress), y: lerp(point.y, seat.point.y, seat.progress) };
			style = { tone: 'drawn', alpha: 1, size: Math.min(poolSize * 1.25, drawState.seatRadius) / radius };
		} else if (drawState.flicker.has(order)) {
			style = { tone: 'drawn', alpha: 1, size: poolStyle.size };
		}
		addStyledDot(scene, point, radius, mapTo, style, progress, lerp(visibility, 1, progress));
	});
};

const drawPoolOutline = (ctx: CanvasRenderingContext2D, frame: FrameState, pool: PoolLayout) => {
	const alpha = 0.3 * clamp01(frame.gather * 1.5 - 0.5);
	if (alpha <= 0) {
		return;
	}
	ctx.save();
	ctx.setLineDash([4, 6]);
	ctx.lineWidth = 1;
	ctx.strokeStyle = color(frame.palette, 'ink', alpha);
	ctx.beginPath();
	ctx.arc(pool.center.x, pool.center.y, pool.radius * 1.15, 0, Math.PI * 2);
	ctx.stroke();
	ctx.restore();
};

const roundedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) => {
	ctx.beginPath();
	ctx.roundRect(x, y, width, height, radius);
};

// A mini Wallet: the gradient back, the white card with its two soft rings, and the front pocket with its notch.
// Proportions follow the Wallet component without images, 384px wide. Drawn at 0,0 into its own canvas.
const drawWallet = (ctx: CanvasRenderingContext2D, palette: Palette, width: number, height: number) => {
	const unit = width / 384;
	const ring = 11 * unit;
	const notch = { shift: 50 * unit, width: 40 * unit, depth: 14 * unit };
	const frontTop = 3 * ring + 28 * unit - notch.depth;
	const gradient = ctx.createLinearGradient(0, 0, width, 0);
	gradient.addColorStop(0, color(palette, 'walletFrom'));
	gradient.addColorStop(1, color(palette, 'walletTo'));

	roundedRect(ctx, 0, 0, width, height, 12 * unit);
	ctx.fillStyle = gradient;
	ctx.fill();
	ctx.clip();

	[
		{ grow: 2 * ring, fill: 'rgba(255,255,255,0.3)' },
		{ grow: ring, fill: 'rgba(255,255,255,0.5)' },
		{ grow: 0, fill: color(palette, 'walletCard') },
	].forEach(({ grow, fill }) => {
		roundedRect(ctx, 3 * ring - grow, 3 * ring - grow, width - 6 * ring + 2 * grow, height, 3 * unit + grow);
		ctx.fillStyle = fill;
		ctx.fill();
	});

	ctx.shadowColor = 'rgba(0,0,0,0.12)';
	ctx.shadowBlur = 8 * unit;
	ctx.shadowOffsetY = -2 * unit;
	ctx.beginPath();
	ctx.moveTo(0, frontTop);
	ctx.lineTo(notch.shift, frontTop);
	ctx.lineTo(notch.shift + notch.width, frontTop + notch.depth);
	ctx.lineTo(width - notch.shift - notch.width, frontTop + notch.depth);
	ctx.lineTo(width - notch.shift, frontTop);
	ctx.lineTo(width, frontTop);
	ctx.lineTo(width, height);
	ctx.lineTo(0, height);
	ctx.closePath();
	ctx.fillStyle = gradient;
	ctx.fill();
};

// Faded wallets are stamped from one opaque drawing, so their layers do not show through each other
const getWalletSprite = (scene: Scene, palette: Palette, row: ProgramRow, ratio: number) => {
	const key = [row.width, row.height, ratio, palette.walletFrom, palette.walletTo, palette.walletCard].join('|');
	if (scene.walletSprite?.key !== key) {
		const canvas = document.createElement('canvas');
		canvas.width = Math.ceil(row.width * ratio);
		canvas.height = Math.ceil(row.height * ratio);
		const spriteContext = canvas.getContext('2d');
		if (spriteContext) {
			spriteContext.scale(ratio, ratio);
			drawWallet(spriteContext, palette, row.width, row.height);
		}
		scene.walletSprite = { key, canvas };
	}

	return scene.walletSprite.canvas;
};

const drawPrograms = (
	ctx: CanvasRenderingContext2D,
	scene: Scene,
	frame: FrameState,
	row: ProgramRow,
	filled: ReadonlyMap<number, number>,
) => {
	const { visibility } = frame.draw;
	if (visibility <= 0) {
		return;
	}
	const { width } = frame.viewport;
	const { palette } = frame;
	// The row fades out towards the edges, within the outer wallets themselves
	const edgeFade = (x: number) => clamp01(Math.min(x, width - x) / (width * 0.15));

	const sprite = getWalletSprite(scene, palette, row, ctx.getTransform().a);
	row.wallets.forEach(({ x, column }) => {
		const amount = isMiddleColumn(column) ? (filled.get(column) ?? 0) : 0;
		ctx.globalAlpha = lerp(0.35, 1, amount) * edgeFade(x) * visibility;
		if (ctx.globalAlpha > 0) {
			ctx.drawImage(sprite, x - row.width / 2, row.y - row.height / 2, row.width, row.height);
		}
	});
	ctx.globalAlpha = 1;

	// The size of the step text below the map: 16px on narrow cards, 18px on wide ones
	ctx.font = `500 ${width >= 700 ? 18 : 16}px ${scene.fontFamily}`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'bottom';
	ctx.fillStyle = color(palette, 'accent', visibility);
	ctx.fillText(frame.programsLabel, width / 2, row.y - row.height / 2 - 12);
};

export const drawFrame = (ctx: CanvasRenderingContext2D, scene: Scene, frame: FrameState) => {
	ctx.clearRect(0, 0, frame.viewport.width, frame.viewport.height);
	addWorld(scene, frame);
	if (frame.introMs !== null) {
		fillDots(ctx, scene, frame.palette);

		return;
	}
	addDense(scene, frame);
	fillDots(ctx, scene, frame.palette);

	// The cluster, the program row, then the people on top, so those who fly land on the wallets
	const pool = getPoolLayout(frame);
	const row = getProgramRow(frame.viewport);
	const drawState = getDrawState(scene, frame, pool, row);
	drawPoolOutline(ctx, frame, pool);
	drawPrograms(ctx, scene, frame, row, drawState.filled);
	addPool(scene, frame, pool, drawState);
	fillDots(ctx, scene, frame.palette);
};
