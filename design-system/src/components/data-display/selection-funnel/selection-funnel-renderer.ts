import { getPoolOffset, getPoolRadius, pickWinners } from './selection-funnel-layout';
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
// HSL channels per tone, e.g. "40 85% 90%"; `tick` for the check mark on the people the draw picks
export type Palette = Record<Tone | 'tick', string>;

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

// `winners` in the order they are picked; `stayRank` numbers those who stay, in pool order
type DrawPlan = { seed: number; winners: number[]; stayRank: Map<number, number> };

export type Scene = {
	world: { lat: Float32Array; lon: Float32Array; flags: Uint8Array };
	dense: { lat: Float32Array; lon: Float32Array; country: Uint8Array; community: Uint8Array };
	// Indices of the dense dots that belong to a community, ordered by community
	pool: number[];
	fontFamily: string;
	// By tone and opacity step, reused every frame instead of collecting dots in new arrays
	buckets: (DotBucket | undefined)[];
	// Who the current draw picks and where they go, worked out once per draw
	drawPlan: DrawPlan | null;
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
	draw: { ms: number; seed: number; visibility: number };
	// Under the pool before the draw, and under the two circles the draw leaves behind
	labels: { pool: string; candidates: string; recipients: string };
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

const getPoolLayout = (frame: FrameState): Circle => ({
	center: {
		x: frame.viewport.width / 2,
		y: frame.viewport.height / 2,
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

type Tick = { x: number; y: number; radius: number; progress: number };

type Circle = { center: Point; radius: number };

type DrawState = {
	flicker: Set<number>;
	// Pool order of each person picked → `tick`: how far their dot has grown and their tick is drawn, `flight`: how
	// far they are on their way to the recipients, `seat`: their place among them. All 0 to 1 but the seat.
	chosen: Map<number, { tick: number; flight: number; seat: number }>;
	winnerCount: number;
	stayRank: ReadonlyMap<number, number>;
	dim: number;
	// 0 to 1, the one pool parting into candidates and recipients
	split: number;
	// 0 to 1, those who stay closing the gaps the recipients left
	repack: number;
};

const FLICKER_MS = 900;
const FLICKER_STEP_MS = 90;
const DIM_MS = FLICKER_MS;
const CHOOSE_START_MS = FLICKER_MS + 100;
const CHOOSE_STAGGER_MS = 40;
const CHOOSE_MS = 500;
// Each person leaves a moment after their tick is drawn, so the pool empties in the order of the draw
const FLIGHT_DELAY_MS = 100;
const FLIGHT_MS = 750;
const SPLIT_START_MS = CHOOSE_START_MS + CHOOSE_MS - 200;
const SPLIT_MS = 1000;
const REPACK_START_MS = SPLIT_START_MS + 400;
const REPACK_MS = 1100;

// The two circles after the draw, next to the pool before it: each smaller, their centers this far to either side
const GROUP_RADIUS_SHARE = 0.8;
const GROUP_DISTANCE_SHARE = 1.35;

// Half of the pool, as in the numbers of the last two steps
const getWinnerCount = (poolSize: number) => Math.round(poolSize / 2);

const getDrawPlan = (scene: Scene, seed: number) => {
	if (scene.drawPlan?.seed !== seed) {
		const count = scene.pool.length;
		const winners = pickWinners(count, getWinnerCount(count), seed);
		const picked = new Set(winners);
		const stayRank = new Map<number, number>();
		for (let order = 0; order < count; order++) {
			if (!picked.has(order)) {
				stayRank.set(order, stayRank.size);
			}
		}
		scene.drawPlan = { seed, winners, stayRank };
	}

	return scene.drawPlan;
};

const NO_STAY_RANK: ReadonlyMap<number, number> = new Map();

const getDrawState = (scene: Scene, frame: FrameState): DrawState => {
	const count = scene.pool.length;
	const { ms, seed, visibility } = frame.draw;
	const state: DrawState = {
		flicker: new Set(),
		chosen: new Map(),
		winnerCount: 0,
		stayRank: NO_STAY_RANK,
		dim: 0,
		split: 0,
		repack: 0,
	};
	if (visibility <= 0 || ms < 0 || count === 0) {
		return state;
	}
	if (ms < FLICKER_MS) {
		const bucket = Math.floor(ms / FLICKER_STEP_MS);
		pickWinners(count, getWinnerCount(count), seed + bucket * 7919).forEach((order) => state.flicker.add(order));

		return state;
	}

	// Leaving the step winds everything back with `visibility`
	const { winners, stayRank } = getDrawPlan(scene, seed);
	state.winnerCount = winners.length;
	state.stayRank = stayRank;
	state.dim = clamp01((ms - DIM_MS) / 300) * visibility;
	state.split = clamp01((ms - SPLIT_START_MS) / SPLIT_MS) * visibility;
	state.repack = clamp01((ms - REPACK_START_MS) / REPACK_MS) * visibility;
	winners.forEach((order, seat) => {
		const start = CHOOSE_START_MS + seat * CHOOSE_STAGGER_MS;
		state.chosen.set(order, {
			tick: clamp01((ms - start) / CHOOSE_MS) * visibility,
			flight: clamp01((ms - start - CHOOSE_MS - FLIGHT_DELAY_MS) / FLIGHT_MS) * visibility,
			seat,
		});
	});

	return state;
};

// The pool of candidates moves to the left and tightens around those who stay; the recipients gather to its right
const getGroups = (pool: Circle, { split, repack }: DrawState): { candidates: Circle; recipients: Circle } => {
	const distance = pool.radius * GROUP_DISTANCE_SHARE * easeInOutCubic(split);
	const groupRadius = pool.radius * GROUP_RADIUS_SHARE;

	return {
		candidates: {
			center: { x: pool.center.x - distance, y: pool.center.y },
			radius: lerp(pool.radius, groupRadius, easeInOutCubic(repack)),
		},
		recipients: { center: { x: pool.center.x + distance, y: pool.center.y }, radius: groupRadius },
	};
};

// Grows past its size and settles back
const easeOutBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

// Community dots: on the map until the pool step, then gathered into one cluster. The draw ticks the people it
// picks and sends them over to the recipients in an arc, while the others close ranks.
// Returns the ticks, to draw on top of the dots.
const addPool = (scene: Scene, frame: FrameState, pool: Circle, drawState: DrawState): Tick[] => {
	const ticks: Tick[] = [];
	const { viewport, camera, step, previousStep, fade, gather } = frame;
	const visibility = getDenseVisibility(camera.zoom);
	const radius = getDenseRadius(frame);
	const { lat, lon, country, community } = scene.dense;
	const count = scene.pool.length;
	const mapStep = (value: number) => Math.min(value, POOL_STEP - 1);
	const poolSize = Math.max(radius * 1.35, Math.min(7, pool.radius * 0.09));
	const { candidates, recipients } = getGroups(pool, drawState);
	const repack = easeInOutCubic(drawState.repack);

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

		const poolStyle: DotStyle = { tone: POOL_TONES[order % POOL_TONES.length], alpha: 1, size: poolSize / radius };
		let style: DotStyle = { ...poolStyle, alpha: lerp(1, 0.55, drawState.dim) };
		let offset = getPoolOffset(order, count, pool.radius);
		const stayRank = drawState.stayRank.get(order);
		if (stayRank !== undefined && repack > 0) {
			const packed = getPoolOffset(stayRank, drawState.stayRank.size, candidates.radius);
			offset = { x: lerp(offset.x, packed.x, repack), y: lerp(offset.y, packed.y, repack) };
		}
		let seat = { x: candidates.center.x + offset.x, y: candidates.center.y + offset.y };

		const chosen = drawState.chosen.get(order);
		if (chosen && chosen.tick > 0) {
			const flight = easeInOutCubic(chosen.flight);
			const landing = getPoolOffset(chosen.seat, drawState.winnerCount, recipients.radius);
			seat = {
				x: lerp(seat.x, recipients.center.x + landing.x, flight),
				// Lifts off and comes down again, so the paths fan out over the gap instead of running through it
				y: lerp(seat.y, recipients.center.y + landing.y, flight) - Math.sin(Math.PI * flight) * pool.radius * 0.45,
			};
			// The dot pops in the first half, the tick is drawn in the second
			const chosenRadius = poolSize * lerp(1, 1.3, easeOutBack(clamp01(chosen.tick * 2)));
			style = { tone: 'drawn', alpha: 1, size: chosenRadius / radius };
			ticks.push({ ...seat, radius: chosenRadius, progress: clamp01(chosen.tick * 2 - 1) });
		} else if (drawState.flicker.has(order)) {
			style = { tone: 'drawn', alpha: 1, size: poolStyle.size };
		}

		const point = { x: lerp(mapPoint.x, seat.x, progress), y: lerp(mapPoint.y, seat.y, progress) };
		addStyledDot(scene, point, radius, mapTo, style, progress, lerp(visibility, 1, progress));
	});

	return ticks;
};

const drawOutline = (ctx: CanvasRenderingContext2D, { center, radius }: Circle, strokeStyle: string) => {
	ctx.save();
	ctx.setLineDash([4, 6]);
	ctx.lineWidth = 1;
	ctx.strokeStyle = strokeStyle;
	ctx.beginPath();
	ctx.arc(center.x, center.y, radius * 1.15, 0, Math.PI * 2);
	ctx.stroke();
	ctx.restore();
};

const drawLabel = (ctx: CanvasRenderingContext2D, text: string, { center, radius }: Circle) =>
	ctx.fillText(text, center.x, center.y + radius * 1.15 + 12);

const drawGroups = (ctx: CanvasRenderingContext2D, scene: Scene, frame: FrameState, pool: Circle, drawState: DrawState) => {
	const { palette, labels, viewport } = frame;
	const { candidates, recipients } = getGroups(pool, drawState);
	// The size of the text below the map; on narrow cards that of the step labels, as the circles sit close together
	const fontSize = viewport.width >= 700 ? 20 : 16;
	ctx.font = `500 ${fontSize}px ${scene.fontFamily}`;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'top';

	const poolAlpha = clamp01(frame.gather * 1.5 - 0.5);
	if (poolAlpha > 0) {
		drawOutline(ctx, candidates, color(palette, 'ink', 0.3 * poolAlpha));
		// The pool keeps its name until the draw starts to pick, so it is gone before the two circles get theirs
		ctx.fillStyle = color(palette, 'ink', 0.85 * poolAlpha * (1 - drawState.dim));
		drawLabel(ctx, labels.pool, candidates);
	}
	const split = easeInOutCubic(drawState.split);
	if (split <= 0) {
		return;
	}
	drawOutline(ctx, recipients, color(palette, 'drawn', 0.6 * split));
	ctx.fillStyle = color(palette, 'ink', 0.85 * split);
	drawLabel(ctx, labels.candidates, candidates);
	ctx.fillStyle = color(palette, 'drawn', split);
	drawLabel(ctx, labels.recipients, recipients);
};

// A check mark drawn stroke by stroke: the short leg first, then the long one
const drawTicks = (ctx: CanvasRenderingContext2D, palette: Palette, ticks: readonly Tick[]) => {
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.strokeStyle = color(palette, 'tick');
	ticks.forEach(({ x, y, radius, progress }) => {
		if (progress <= 0) {
			return;
		}
		const start = { x: x - radius * 0.42, y: y + radius * 0.02 };
		const corner = { x: x - radius * 0.1, y: y + radius * 0.34 };
		const end = { x: x + radius * 0.44, y: y - radius * 0.3 };
		const short = clamp01(progress / 0.35);
		const long = clamp01((progress - 0.35) / 0.65);
		ctx.lineWidth = Math.max(1.25, radius * 0.24);
		ctx.beginPath();
		ctx.moveTo(start.x, start.y);
		ctx.lineTo(lerp(start.x, corner.x, short), lerp(start.y, corner.y, short));
		if (long > 0) {
			ctx.lineTo(lerp(corner.x, end.x, long), lerp(corner.y, end.y, long));
		}
		ctx.stroke();
	});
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

	const pool = getPoolLayout(frame);
	const drawState = getDrawState(scene, frame);
	drawGroups(ctx, scene, frame, pool, drawState);
	const ticks = addPool(scene, frame, pool, drawState);
	fillDots(ctx, scene, frame.palette);
	drawTicks(ctx, frame.palette, ticks);
};
