export type HeadingSize = 1 | 2 | 3 | 4 | 5 | 6;

// Hyphenate only long words: without the limits iOS Safari splits short ones ("reach-es").
// Safari ignores hyphenate-limit-chars and needs the -webkit- pair.
const wrapping =
	'wrap-anywhere text-balance hyphens-auto [hyphenate-limit-chars:12_5_5] [-webkit-hyphenate-limit-before:5] [-webkit-hyphenate-limit-after:5]';

export const headingStyles: Record<HeadingSize, string> = {
	1: `text-5xl md:text-6xl ${wrapping}`,
	2: `text-4xl md:text-5xl ${wrapping}`,
	3: `text-3xl md:text-4xl ${wrapping}`,
	4: `text-2xl md:text-3xl ${wrapping}`,
	5: `text-xl md:text-2xl ${wrapping}`,
	6: `text-lg md:text-xl ${wrapping}`,
};
