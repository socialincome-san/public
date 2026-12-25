import type { AnySearchParams } from '@/app/page-props';
import { getQueryValue } from '@/components/filters/filter-query';
import { toSdgGoals } from '@/components/sdg/sdg.utils';
import type { CountryTranslator } from '@/lib/i18n/country-name';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { PublicFocusStatsBySlugMap } from '@/modules/focuses/focus.types';
import type { SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import type { FocusStory } from './focus.types';
import { getFocusSlug, getFocusText, getFocusTitle } from './focus.utils';
import { COUNTRY_QUERY_KEY, SDG_QUERY_KEY } from './focuses-overview-query';

export type FilterOption = {
	value: string;
	label: string;
	shortLabel?: string;
};

export const getCountryQuery = (searchParams?: AnySearchParams) => {
	return getQueryValue(searchParams, COUNTRY_QUERY_KEY);
};

export const getSdgQuery = (searchParams?: AnySearchParams) => {
	return getQueryValue(searchParams, SDG_QUERY_KEY);
};

const normalizeSearchValue = (value: string) => value.toLowerCase();

export const focusMatchesSearchQuery = (focus: FocusStory, searchQuery: string) => {
	const keywords = [getFocusTitle(focus.content), getFocusSlug(focus), focus.content.portalSlug, getFocusText(focus.content)]
		.map((value) => normalizeSearchValue(value))
		.join(' ');
	const searchTerms = normalizeSearchValue(searchQuery).split(/\s+/);

	return searchTerms.every((term) => keywords.includes(term));
};

export const focusMatchesCountryQuery = (
	focus: FocusStory,
	statsBySlug: PublicFocusStatsBySlugMap,
	selectedCountryIsoCode: string | undefined,
) => {
	if (!selectedCountryIsoCode) {
		return true;
	}

	const focusSlug = getFocusSlug(focus);

	return (
		statsBySlug[focusSlug]?.countryIsoCodes.some((countryIsoCode) => countryIsoCode === selectedCountryIsoCode) ?? false
	);
};

export const focusMatchesSdgQuery = (focus: FocusStory, selectedSdg: string | undefined) => {
	if (!selectedSdg) {
		return true;
	}

	return toSdgGoals(focus.content.sdgs).some((goal) => String(goal) === selectedSdg);
};

export const sortFocusesByCandidatesCountDesc = (focuses: FocusStory[], statsBySlug: PublicFocusStatsBySlugMap) =>
	[...focuses].sort((focusA, focusB) => {
		const candidatesCountA = statsBySlug[getFocusSlug(focusA)]?.candidatesCount ?? 0;
		const candidatesCountB = statsBySlug[getFocusSlug(focusB)]?.candidatesCount ?? 0;

		return candidatesCountB - candidatesCountA;
	});

export const getCountryFilterOptions = (
	focuses: FocusStory[],
	statsBySlug: PublicFocusStatsBySlugMap,
	tCountries: CountryTranslator,
	lang: WebsiteLanguage,
): FilterOption[] => {
	const optionsByCountryIsoCode = new Map<string, FilterOption>();

	focuses.forEach((focus) => {
		const focusSlug = getFocusSlug(focus);
		const stats = statsBySlug[focusSlug];

		stats?.countryIsoCodes.forEach((countryIsoCode) => {
			optionsByCountryIsoCode.set(countryIsoCode, {
				value: countryIsoCode,
				label: tCountries(countryIsoCode),
			});
		});
	});

	return [...optionsByCountryIsoCode.values()].sort((optionA, optionB) => optionA.label.localeCompare(optionB.label, lang));
};

type SdgLabels = {
	// e.g. "SDG 1: No Poverty"
	getLabel: (goal: SdgGoal) => string;
	// e.g. "SDG 1"
	getShortLabel: (goal: SdgGoal) => string;
};

export const getSdgFilterOptions = (focuses: FocusStory[], { getLabel, getShortLabel }: SdgLabels): FilterOption[] =>
	toSdgGoals(focuses.flatMap((focus) => focus.content.sdgs ?? [])).map((goal) => ({
		value: String(goal),
		label: getLabel(goal),
		shortLabel: getShortLabel(goal),
	}));
