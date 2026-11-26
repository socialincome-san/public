import { type Camera } from './selection-funnel-projection';

// World, Africa, Sub-Sahara, countries, communities, pool, draw
export const STEP_COUNT = 7;
export const POOL_STEP = 5;
export const DRAW_STEP = 6;

// The first step includes the globe intro
export const STEP_DURATIONS_MS = [6500, 4500, 4500, 4500, 4500, 4500, 9500];

const WEST_AFRICA: Camera = { lon: -6.5, lat: 7.8, zoom: 15 };
export const STEP_CAMERAS: readonly Camera[] = [
	{ lon: 10, lat: 12, zoom: 1 },
	{ lon: 18, lat: 3, zoom: 2.3 },
	{ lon: 18, lat: -6, zoom: 2.7 },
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
	captionMs: 3400,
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

export const getWorldDotStyle = (step: number, flags: number): DotStyle => {
	if (step === 0) {
		return style('ink', 0.55);
	}
	if (step === 1) {
		return flags & IN_AFRICA ? style('accent', 1) : style('ink', 0.12);
	}
	if (flags & IN_SUB_SAHARA) {
		return style('accent', 1);
	}

	return style('ink', flags & IN_AFRICA ? 0.3 : 0.08);
};

// `country` and `community` are 0 for none. The pool keeps community dots in their step before the pool step.
export const getDenseDotStyle = (step: number, country: number, community: number): DotStyle => {
	if (step <= 2) {
		return style('ink', 0.4);
	}
	if (step === 3) {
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
