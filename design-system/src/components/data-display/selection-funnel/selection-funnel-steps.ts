import { type Camera } from './selection-funnel-projection';

// Everyone, extreme poverty, Sub-Saharan Africa, countries, communities, candidates, recipients
export const STEP_COUNT = 7;
const POVERTY_STEP = 1;
const COUNTRIES_STEP = 3;
export const POOL_STEP = 5;
export const DRAW_STEP = 6;

// The first step includes the globe intro
export const STEP_DURATIONS_MS = [6500, 4500, 4500, 4500, 4500, 4500, 9500];

const WEST_AFRICA: Camera = { lon: -6.5, lat: 7.8, zoom: 15 };
// The world dots run from 56°S to 76°N; 10°N puts them in the middle of the canvas
const WORLD: Camera = { lon: 10, lat: 10, zoom: 1 };
export const STEP_CAMERAS: readonly Camera[] = [
	WORLD,
	WORLD,
	{ lon: 18, lat: 2, zoom: 2 },
	WEST_AFRICA,
	WEST_AFRICA,
	WEST_AFRICA,
	WEST_AFRICA,
];

export const INTRO = {
	globeLat: 12,
	// Share of the shorter canvas side
	globeRadius: 0.42,
	degreesPerSecond: 14,
	spinMs: 1200,
	unrollMs: 1400,
};

export const CROSSFADE_MS = 1100;
export const POOL_GATHER_MS = 1400;

// `ink` for plain dots, `accent` for what a step is about, `drawn` for the people the draw picks
export type Tone = 'ink' | 'accent' | 'drawn' | 'pool1' | 'pool2' | 'pool3' | 'pool4' | 'pool5';
export type DotStyle = { tone: Tone; alpha: number; size: number };

// The pool reads as different people
export const POOL_TONES: readonly Tone[] = ['pool1', 'pool2', 'pool3', 'pool4', 'pool5'];

const style = (tone: Tone, alpha: number, size = 1): DotStyle => ({ tone, alpha, size });

// Bits of the world dot flags in the JSON
const IN_AFRICA = 1;
const IN_SUB_SAHARA = 2;

// Share of a region's dots lit for extreme poverty. About 4 dots stand for 10 million people below $3 a day
// (World Bank Poverty and Inequality Platform, 2025): Sub-Saharan Africa 584 million, then by the region number
// in the flags: none (high-income countries), Middle East, North Africa, Afghanistan and Pakistan 121, South Asia
// 35, East Asia and Pacific 42, Latin America 27, Europe and Central Asia 5.
const SUB_SAHARA_POVERTY_SHARE = 0.75;
const REGION_POVERTY_SHARES = [0, 0.36, 0.3, 0.08, 0.04, 0.007];

// A fixed number from 0 to 1 per dot, so the same dots light up every time
const hash01 = (index: number) => {
	let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b);
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35);
	h ^= h >>> 16;

	return (h >>> 0) / 2 ** 32;
};

const isInPoverty = (flags: number, index: number) => {
	const share = flags & IN_SUB_SAHARA ? SUB_SAHARA_POVERTY_SHARE : (REGION_POVERTY_SHARES[flags >> 2] ?? 0);

	return hash01(index) < share;
};

export const getWorldDotStyle = (step: number, flags: number, index: number): DotStyle => {
	if (step === 0) {
		return style('ink', 0.55);
	}
	if (step === POVERTY_STEP) {
		return isInPoverty(flags, index) ? style('accent', 1) : style('ink', 0.3);
	}
	// South of the Sahara the dots lit for poverty stay lit, so the step before narrows down instead of changing
	if (flags & IN_SUB_SAHARA) {
		return isInPoverty(flags, index) ? style('accent', 1) : style('ink', 0.4);
	}

	return style('ink', flags & IN_AFRICA ? 0.2 : 0.08);
};

// `country` and `community` are 0 for none. The pool keeps community dots in their step before the pool step.
export const getDenseDotStyle = (step: number, country: number, community: number): DotStyle => {
	if (step < COUNTRIES_STEP) {
		return style('ink', 0.4);
	}
	if (step === COUNTRIES_STEP) {
		return country ? style('accent', 1) : style('ink', 0.16);
	}
	const dim = step >= POOL_STEP ? 0.4 : 1;
	if (community && step === POOL_STEP - 1) {
		return style('accent', 1, 1.35);
	}

	return style('ink', (country ? 0.3 : 0.1) * dim);
};

// World dots give way to the dense dots of West Africa as the map zooms in
export const getWorldVisibility = (zoom: number) => Math.min(1, Math.max(0, (4 - zoom) / 1));
export const getDenseVisibility = (zoom: number) => Math.min(1, Math.max(0, (zoom - 3) / 6));
