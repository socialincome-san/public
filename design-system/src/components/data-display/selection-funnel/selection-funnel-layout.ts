import { type Point, type Viewport } from './selection-funnel-projection';

const GOLDEN_ANGLE = 2.39996;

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
