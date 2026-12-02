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

export type Scene = {
	world: { lat: Float32Array; lon: Float32Array; flags: Uint8Array };
	dense: { lat: Float32Array; lon: Float32Array; country: Uint8Array; community: Uint8Array };
	// Indices of the dense dots that belong to a community, ordered by community
	pool: number[];
	fontFamily: string;
	// By tone and opacity step, reused every frame instead of collecting dots in new arrays
	buckets: (DotBucket | undefined)[];
	// Who the current draw picks and where they go, worked out once per draw
	drawPlan: { seed: number; winners: number[] } | null;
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

type PoolLayout = { center: Point; radius: number };

const getPoolLayout = (frame: FrameState): PoolLayout => ({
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

type DrawState = {
	flicker: Set<number>;
	// Pool order of each person picked → 0 to 1, how far their dot has grown and their tick is drawn
	chosen: Map<number, number>;
	dim: number;
};

const FLICKER_MS = 1200;
const FLICKER_STEP_MS = 90;
const DIM_MS = 1200;
const CHOOSE_START_MS = 1350;
const CHOOSE_STAGGER_MS = 55;
const CHOOSE_MS = 650;

// Half of the pool, as in the numbers of the last two steps
const getWinnerCount = (poolSize: number) => Math.round(poolSize / 2);

const getDrawPlan = (scene: Scene, seed: number) => {
	if (scene.drawPlan?.seed !== seed) {
		const count = scene.pool.length;
		scene.drawPlan = { seed, winners: pickWinners(count, getWinnerCount(count), seed) };
	}

	return scene.drawPlan;
};

const getDrawState = (scene: Scene, frame: FrameState): DrawState => {
	const count = scene.pool.length;
	const { ms, seed, visibility } = frame.draw;
	const state: DrawState = { flicker: new Set(), chosen: new Map(), dim: 0 };
	if (visibility <= 0 || ms < 0 || count === 0) {
		return state;
	}
	if (ms < FLICKER_MS) {
		const bucket = Math.floor(ms / FLICKER_STEP_MS);
		pickWinners(count, getWinnerCount(count), seed + bucket * 7919).forEach((order) => state.flicker.add(order));

		return state;
	}

	state.dim = clamp01((ms - DIM_MS) / 300) * visibility;
	getDrawPlan(scene, seed).winners.forEach((order, winnerIndex) => {
		const start = CHOOSE_START_MS + winnerIndex * CHOOSE_STAGGER_MS;
		state.chosen.set(order, clamp01((ms - start) / CHOOSE_MS) * visibility);
	});

	return state;
};

// Grows past its size and settles back
const easeOutBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

// Community dots: on the map until the pool step, then gathered into one cluster, where the draw picks people.
// Returns the ticks of those picked, to draw on top of the dots.
const addPool = (scene: Scene, frame: FrameState, pool: PoolLayout, drawState: DrawState): Tick[] => {
	const ticks: Tick[] = [];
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
		const point = {
			x: lerp(mapPoint.x, pool.center.x + offset.x, progress),
			y: lerp(mapPoint.y, pool.center.y + offset.y, progress),
		};
		let style: DotStyle = { ...poolStyle, alpha: lerp(1, 0.45, drawState.dim) };
		const chosen = drawState.chosen.get(order);
		if (chosen !== undefined && chosen > 0) {
			// The dot pops in the first half, the tick is drawn in the second
			const chosenRadius = poolSize * lerp(1, 1.3, easeOutBack(clamp01(chosen * 2)));
			style = { tone: 'drawn', alpha: 1, size: chosenRadius / radius };
			ticks.push({ ...point, radius: chosenRadius, progress: clamp01(chosen * 2 - 1) });
		} else if (drawState.flicker.has(order)) {
			style = { tone: 'drawn', alpha: 1, size: poolStyle.size };
		}
		addStyledDot(scene, point, radius, mapTo, style, progress, lerp(visibility, 1, progress));
	});

	return ticks;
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
	drawPoolOutline(ctx, frame, pool);
	const ticks = addPool(scene, frame, pool, drawState);
	fillDots(ctx, scene, frame.palette);
	drawTicks(ctx, frame.palette, ticks);
};
