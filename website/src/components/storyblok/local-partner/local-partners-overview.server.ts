import type { AnySearchParams } from '@/app/page-props';
import { getQueryValue } from '@/components/filters/filter-query';
import type { FilterStatus } from '@/components/filters/status-filter';
import { translateCountryName, type CountryTranslator } from '@/lib/i18n/country-name';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { getCountryNameFromIsoCode } from '@/lib/types/country';
import { normalizeSearchText } from '@/lib/utils/string-utils';
import type { PublicLocalPartnerOverviewStatsMap } from '@/modules/local-partners/local-partner.types';
import type { LocalPartnerStory } from './local-partner.types';
import {
	getLocalPartnerDescription,
	getLocalPartnerIsoCode,
	getLocalPartnerPortalSlug,
	getLocalPartnerSlug,
	getLocalPartnerTitle,
} from './local-partner.utils';
import { COUNTRY_QUERY_KEY } from './local-partners-overview-query';

export type FilterOption = {
	value: string;
	label: string;
};

export const getCountryQuery = (searchParams?: AnySearchParams) => {
	return getQueryValue(searchParams, COUNTRY_QUERY_KEY).toUpperCase();
};

const getNormalizedIsoCode = (localPartner: LocalPartnerStory) =>
	getLocalPartnerIsoCode(localPartner.content)?.toUpperCase();

// Matches the translated and the English country name, so "Schweiz" and "Switzerland" both work on the German page
export const localPartnerMatchesSearchQuery = (
	localPartner: LocalPartnerStory,
	searchQuery: string,
	tCountries: CountryTranslator,
) => {
	const countryIsoCode = getLocalPartnerIsoCode(localPartner.content) ?? '';
	const keywords = [
		getLocalPartnerTitle(localPartner.content),
		getLocalPartnerSlug(localPartner),
		getLocalPartnerDescription(localPartner.content),
		countryIsoCode,
		translateCountryName(tCountries, countryIsoCode),
		getCountryNameFromIsoCode(countryIsoCode),
	]
		.map(normalizeSearchText)
		.join(' ');
	const searchTerms = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean);

	return searchTerms.length > 0 && searchTerms.every((term) => keywords.includes(term));
};

export const localPartnerMatchesCountryQuery = (
	localPartner: LocalPartnerStory,
	selectedCountryIsoCode: string | undefined,
) => {
	if (!selectedCountryIsoCode) {
		return true;
	}

	return getNormalizedIsoCode(localPartner) === selectedCountryIsoCode;
};

// A partnership is concluded once every program with its recipients is; partners without stats count as active
export const getLocalPartnerStatus = (
	localPartner: LocalPartnerStory,
	statsByPortalSlug: PublicLocalPartnerOverviewStatsMap,
): FilterStatus =>
	statsByPortalSlug[getLocalPartnerPortalSlug(localPartner.content)]?.isConcluded ? 'concluded' : 'active';

export const getCountryFilterOptions = (
	localPartners: LocalPartnerStory[],
	tCountries: CountryTranslator,
	lang: WebsiteLanguage,
): FilterOption[] => {
	const optionsByCountryIsoCode = new Map<string, FilterOption>();

	localPartners.forEach((localPartner) => {
		const countryIsoCode = getNormalizedIsoCode(localPartner);

		if (countryIsoCode) {
			optionsByCountryIsoCode.set(countryIsoCode, {
				value: countryIsoCode,
				label: translateCountryName(tCountries, countryIsoCode),
			});
		}
	});

	return [...optionsByCountryIsoCode.values()].sort((optionA, optionB) => optionA.label.localeCompare(optionB.label, lang));
};
