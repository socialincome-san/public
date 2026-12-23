export type HeadingSize = 1 | 2 | 3 | 4 | 5 | 6;

// Hyphenate only longer words: without the limits iOS Safari splits short ones ("reach-es").
// Safari ignores hyphenate-limit-chars and needs the -webkit- pair.
// Not stricter than 7/3/4: Chrome applies the word length to what is left after an earlier hyphen, so a long word
// in a narrow column ("Wir-kungs-mes-sung") otherwise runs out of allowed breaks and is cut without a hyphen.
const wrapping =
	'wrap-anywhere text-balance hyphens-auto [hyphenate-limit-chars:7_3_4] [-webkit-hyphenate-limit-before:3] [-webkit-hyphenate-limit-after:4]';

export const headingStyles: Record<HeadingSize, string> = {
	1: `text-5xl md:text-6xl ${wrapping}`,
	2: `text-4xl md:text-5xl ${wrapping}`,
	3: `text-3xl md:text-4xl ${wrapping}`,
	4: `text-2xl md:text-3xl ${wrapping}`,
	5: `text-xl md:text-2xl ${wrapping}`,
	6: `text-lg md:text-xl ${wrapping}`,
};
