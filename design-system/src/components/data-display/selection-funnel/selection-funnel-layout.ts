import { type Point, type Viewport } from './selection-funnel-projection';

const GOLDEN_ANGLE = 2.39996;
// Program circles visible across the width; one more is cut off beyond each edge
export const PROGRAM_COLUMNS = 12;
export const WINNER_COUNT = 10;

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

type ProgramCircle = { x: number; column: number };

export type ProgramRow = { y: number; radius: number; circles: ProgramCircle[] };

export const getProgramRow = ({ width, height }: Viewport): ProgramRow => {
	const spacing = width / PROGRAM_COLUMNS;
	const circles: ProgramCircle[] = [];
	for (let column = -1; column <= PROGRAM_COLUMNS; column++) {
		circles.push({ column, x: (column + 0.5) * spacing });
	}

	return { y: height * 0.88, radius: Math.min(spacing * 0.34, height * 0.075), circles };
};

// The middle columns only: the outer ones fade out and only hint that the row goes on
export const isMiddleColumn = (column: number) => column >= 1 && column <= PROGRAM_COLUMNS - 2;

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

// A middle column for each winner; several winners may share one
export const assignPrograms = (winnerCount: number, seed: number) => {
	const random = createRandom(seed ^ 0x9e3779b9);
	const middleCount = PROGRAM_COLUMNS - 2;

	return Array.from({ length: winnerCount }, () => 1 + Math.floor(random() * middleCount));
};

// Where the k-th of n people sits in a program circle
export const getSeatOffset = (seat: number, seats: number, radius: number): Point => {
	if (seats <= 1) {
		return { x: 0, y: 0 };
	}
	const angle = (seat / seats) * Math.PI * 2 - Math.PI / 2;

	return { x: Math.cos(angle) * radius * 0.5, y: Math.sin(angle) * radius * 0.5 };
};
