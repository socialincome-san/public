import { type Point, type Viewport } from './selection-funnel-projection';

const GOLDEN_ANGLE = 2.39996;
// Program wallets visible across the width; one more is cut off beyond each edge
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

// Height of a wallet for its width, as in the Wallet component without images
const WALLET_ASPECT = 0.65;

type ProgramWallet = { x: number; column: number };

// `y` is the middle of the wallets
export type ProgramRow = { y: number; width: number; height: number; wallets: ProgramWallet[] };

export const getProgramRow = ({ width, height }: Viewport): ProgramRow => {
	const spacing = width / PROGRAM_COLUMNS;
	const wallets: ProgramWallet[] = [];
	for (let column = -1; column <= PROGRAM_COLUMNS; column++) {
		wallets.push({ column, x: (column + 0.5) * spacing });
	}
	const walletWidth = Math.min(spacing * 0.8, height * 0.2);

	return { y: height * 0.87, width: walletWidth, height: walletWidth * WALLET_ASPECT, wallets };
};

// The middle columns only: the outer wallets fade out and only hint that the row goes on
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

const SEATS_PER_LINE = 4;

// Where the k-th of n people sits on the front pocket of a wallet, from the wallet's middle: side by side, four to a line
export const getSeatOffset = (seat: number, seats: number, walletWidth: number): Point => {
	const line = Math.floor(seat / SEATS_PER_LINE);
	const lines = Math.ceil(seats / SEATS_PER_LINE);
	const inLine = Math.min(SEATS_PER_LINE, seats - line * SEATS_PER_LINE);
	const gap = walletWidth * 0.2;

	return {
		x: (seat - line * SEATS_PER_LINE - (inLine - 1) / 2) * gap,
		y: walletWidth * 0.1 + (line - (lines - 1) / 2) * gap,
	};
};
