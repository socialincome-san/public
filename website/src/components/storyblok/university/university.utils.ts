import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import type { ISbStoryData } from '@storyblok/js';

export type UniversityStory = ISbStoryData<University>;

// A university gets its page once it has a description: without one the page would tell visitors and search engines
// nothing the overview does not
export const hasUniversityPage = ({ content }: Pick<UniversityStory, 'content'>) => Boolean(content.description?.trim());

// The abbreviation, e.g. ETH, where there is one
export const getUniversityShortName = ({ shortName, name }: University) => (shortName ?? '').trim() || name;

// Storyblok sends number fields as strings, and an empty field as ''
const toNumber = (value: string | number | undefined) => {
	const number = value === undefined || value === '' ? NaN : Number(value);

	return Number.isFinite(number) ? number : undefined;
};

// The first sentence leads in large type, the rest follows smaller
export const splitUniversityDescription = (description: string, language: string) => {
	const [first, ...rest] = Array.from(
		new Intl.Segmenter(language, { granularity: 'sentence' }).segment(description.trim()),
		({ segment }) => segment,
	);

	return { lead: (first ?? '').trim(), body: rest.join('').trim() };
};

export const getUniversityCoordinates = ({ latitude, longitude }: University) => {
	const lat = toNumber(latitude);
	const lng = toNumber(longitude);

	return lat === undefined || lng === undefined ? undefined : { latitude: lat, longitude: lng };
};

export const getUniversityFoundedYear = ({ foundedYear }: University) => toNumber(foundedYear);

// Zero counts as none: the page then leaves the number out
export const getUniversityNobelPrizes = ({ nobelPrizes }: University) => {
	const count = toNumber(nobelPrizes);

	return count === 0 ? undefined : count;
};

/** The universities before and after one, alphabetically by name. The list wraps around at both ends. */
export const getUniversityNeighbors = (universities: UniversityStory[], uuid: string, language: string) => {
	const sorted = universities.toSorted(
		(left, right) => left.content.name.localeCompare(right.content.name, language) || left.uuid.localeCompare(right.uuid),
	);
	const index = sorted.findIndex((university) => university.uuid === uuid);
	if (index === -1 || sorted.length < 2) {
		return null;
	}

	return {
		previous: sorted[(index - 1 + sorted.length) % sorted.length],
		next: sorted[(index + 1) % sorted.length],
	};
};
