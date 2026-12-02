import { type Point, type Viewport } from './selection-funnel-projection';

const GOLDEN_ANGLE = 2.39996;

const BAR_MIN_PX = 66;
// Bars grow in proportion to their value up to this width; beyond it they would run off any screen
const BAR_PROPORTIONAL_MAX_PX = 240;

// CSS widths of the bars behind the stacked steps. The smallest step gets 66px and the next ones grow in proportion,
// so twice the people is twice the bar. The steps run from hundreds to billions, though, so the large ones share the
// width that is left on a logarithmic scale, up to the full width for the largest.
export const getBarWidths = (values: readonly number[]): string[] => {
	const min = Math.min(...values);
	const max = Math.max(...values);
	const toPx = (value: number) => (BAR_MIN_PX * value) / min;
	const largestProportional = Math.max(...values.filter((value) => toPx(value) <= BAR_PROPORTIONAL_MAX_PX));
	const base = `${Math.round(toPx(largestProportional))}px`;

	return values.map((value) => {
		if (value <= largestProportional) {
			return `${Math.round(toPx(value))}px`;
		}
		const share = Math.log(value / largestProportional) / Math.log(max / largestProportional);

		return `calc(${base} + (100% - ${base}) * ${share.toFixed(3)})`;
	});
};

// mulberry32: small, fast and the same sequence for the same seed
const createRandom = (seed: number) => {
	let state = seed >>> 0;

	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

// Sunflower layout: evenly filled disc, offsets from its center
export const getPoolOffset = (index: number, count: number, radius: number): Point => {
	const distance = radius * Math.sqrt((index + 0.5) / Math.max(count, 1));
	const angle = index * GOLDEN_ANGLE;

	return { x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
};

export const getPoolRadius = ({ width, height }: Viewport) => Math.min(width, height) * 0.2;

// Distinct pool indices, in the order they are drawn
export const pickWinners = (poolSize: number, count: number, seed: number) => {
	const random = createRandom(seed);
	const indices = Array.from({ length: poolSize }, (_, index) => index);
	for (let i = indices.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[indices[i], indices[j]] = [indices[j], indices[i]];
	}

	return indices.slice(0, Math.min(count, poolSize));
};
