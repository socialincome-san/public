import type { AnySearchParams } from '@/app/page-props';
import { getQueryValue } from '@/components/filters/filter-query';
import type { FilterStatus } from '@/components/filters/status-filter';
import type { FocusStory } from '@/components/storyblok/focus/focus.types';
import type { CountryTranslator } from '@/lib/i18n/country-name';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { PublicProgramFilterDataMap, PublicProgramStatsMap } from '@/modules/programs/program.types';
import type { ProgramStory } from './program.types';
import { getProgramPortalSlug, getProgramStoryblokSlug, getProgramTitle } from './program.utils';
import { COUNTRY_QUERY_KEY, FOCUS_QUERY_KEY } from './programs-overview-query';

type FilterOption = {
	value: string;
	label: string;
};

export const getCountryQuery = (searchParams?: AnySearchParams) => {
	return getQueryValue(searchParams, COUNTRY_QUERY_KEY);
};

export const getFocusQuery = (searchParams?: AnySearchParams) => {
	return getQueryValue(searchParams, FOCUS_QUERY_KEY);
};

// Every program that isn't marked as concluded counts as active, also when its stats are missing
export const getProgramStatus = (program: ProgramStory, statsByPortalSlug: PublicProgramStatsMap): FilterStatus =>
	statsByPortalSlug[getProgramPortalSlug(program.content)]?.isConcluded ? 'concluded' : 'active';

export const programMatchesStatusQuery = (
	program: ProgramStory,
	statsByPortalSlug: PublicProgramStatsMap,
	selectedStatus: FilterStatus | undefined,
) => !selectedStatus || getProgramStatus(program, statsByPortalSlug) === selectedStatus;

const normalizeSearchValue = (value: string) => value.toLowerCase();

export const programMatchesSearchQuery = (program: ProgramStory, searchQuery: string) => {
	const keywords = [
		getProgramTitle(program.content),
		getProgramPortalSlug(program.content),
		getProgramStoryblokSlug(program),
		program.content.description,
	]
		.map((value) => normalizeSearchValue(value))
		.join(' ');
	const searchTerms = normalizeSearchValue(searchQuery).split(/\s+/);

	return searchTerms.every((term) => keywords.includes(term));
};

export const programMatchesCountryQuery = (
	program: ProgramStory,
	filterDataByPortalSlug: PublicProgramFilterDataMap,
	selectedCountryIsoCode: string | undefined,
) => {
	if (!selectedCountryIsoCode) {
		return true;
	}

	const portalSlug = getProgramPortalSlug(program.content);

	return Boolean(portalSlug && filterDataByPortalSlug[portalSlug]?.countryIsoCode === selectedCountryIsoCode);
};

export const programMatchesFocusQuery = (
	program: ProgramStory,
	filterDataByPortalSlug: PublicProgramFilterDataMap,
	selectedFocusId: string | undefined,
) => {
	if (!selectedFocusId) {
		return true;
	}

	const portalSlug = getProgramPortalSlug(program.content);

	return Boolean(portalSlug && filterDataByPortalSlug[portalSlug]?.focuses.some(({ id }) => id === selectedFocusId));
};

export const getFilterDataForPrograms = (
	programs: ProgramStory[],
	filterDataByPortalSlug: PublicProgramFilterDataMap,
): PublicProgramFilterDataMap => {
	return programs.reduce<PublicProgramFilterDataMap>((scopedFilterData, program) => {
		const portalSlug = getProgramPortalSlug(program.content);
		const filterData = filterDataByPortalSlug[portalSlug];

		if (filterData) {
			scopedFilterData[portalSlug] = filterData;
		}

		return scopedFilterData;
	}, {});
};

export const getCountryFilterOptions = (
	filterDataByPortalSlug: PublicProgramFilterDataMap,
	tCountries: CountryTranslator,
	lang: WebsiteLanguage,
): FilterOption[] => {
	const optionsByCountryIsoCode = new Map<string, FilterOption>();

	Object.values(filterDataByPortalSlug).forEach(({ countryIsoCode }) => {
		optionsByCountryIsoCode.set(countryIsoCode, {
			value: countryIsoCode,
			label: tCountries(countryIsoCode),
		});
	});

	return [...optionsByCountryIsoCode.values()].sort((optionA, optionB) => optionA.label.localeCompare(optionB.label, lang));
};

export const getFocusTitleBySlug = (focuses: FocusStory[]) => {
	const focusTitleBySlug = new Map<string, string>();

	focuses.forEach((focus) => {
		const slug = focus.content.portalSlug?.trim();
		const title = focus.content.title?.trim();

		if (slug && title) {
			focusTitleBySlug.set(slug, title);
		}
	});

	return focusTitleBySlug;
};

export const getFocusFilterOptions = (
	filterDataByPortalSlug: PublicProgramFilterDataMap,
	focusTitleBySlug: Map<string, string>,
): FilterOption[] => {
	const optionsByFocusId = new Map<string, FilterOption>();

	Object.values(filterDataByPortalSlug).forEach(({ focuses }) => {
		focuses.forEach((focus) => {
			optionsByFocusId.set(focus.id, {
				value: focus.id,
				label: focusTitleBySlug.get(focus.slug) ?? focus.slug,
			});
		});
	});

	return [...optionsByFocusId.values()].sort((optionA, optionB) => optionA.label.localeCompare(optionB.label));
};

export const getFocusIdBySlug = (filterDataByPortalSlug: PublicProgramFilterDataMap, focusSlug: string | undefined) => {
	const normalizedFocusSlug = focusSlug?.trim();

	if (!normalizedFocusSlug) {
		return undefined;
	}

	for (const { focuses } of Object.values(filterDataByPortalSlug)) {
		const matchingFocus = focuses.find(({ slug }) => slug === normalizedFocusSlug);

		if (matchingFocus) {
			return matchingFocus.id;
		}
	}

	return undefined;
};
