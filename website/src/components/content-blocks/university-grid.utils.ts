import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { normalizeSearchText } from '@/lib/utils/string-utils';

export type UniversitySort = 'name' | 'volunteers';

export type UniversityVolunteer = {
	name: string;
	imageSrc?: string;
	href: string;
	isActive: boolean;
};

export type UniversityGridItem = {
	id: string;
	name: string;
	// Found by the search, not shown
	shortName: string;
	city: string;
	logoSrc?: string;
	// Only universities with their own page
	href?: string;
	country?: { code: string; name: string };
	volunteers: UniversityVolunteer[];
};

type UniversityFilter = {
	countryCode?: string;
	searchQuery: string;
};

export const filterUniversities = (universities: UniversityGridItem[], { countryCode, searchQuery }: UniversityFilter) => {
	const searchTerms = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean);

	return universities.filter(
		(university) =>
			(!countryCode || university.country?.code === countryCode) &&
			searchTerms.every((term) =>
				normalizeSearchText(
					[university.name, university.shortName, university.city, university.country?.name].join(' '),
				).includes(term),
			),
	);
};

export const sortUniversities = (universities: UniversityGridItem[], sort: UniversitySort, lang: WebsiteLanguage) =>
	universities.toSorted(
		(a, b) => (sort === 'volunteers' ? b.volunteers.length - a.volunteers.length : 0) || a.name.localeCompare(b.name, lang),
	);

// A card only has room for a few faces: active volunteers first, among them portraits before initials
export const sortUniversityVolunteers = (volunteers: UniversityVolunteer[], lang: WebsiteLanguage) =>
	volunteers.toSorted(
		(a, b) =>
			Number(b.isActive) - Number(a.isActive) ||
			Number(Boolean(b.imageSrc)) - Number(Boolean(a.imageSrc)) ||
			a.name.localeCompare(b.name, lang),
	);
