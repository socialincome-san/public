import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { normalizeSearchText } from '@/lib/utils/string-utils';

export type MobileMoneyProviderSort = 'active' | 'name' | 'countries';

export type MobileMoneyProviderGridItem = {
	id: string;
	name: string;
	// Found by the search, not shown
	operator: string;
	logoSrc?: string;
	href: string;
	countries: { code: string; name: string }[];
	// The countries in which Social Income pays out through the provider
	payoutCountryCodes: string[];
};

type MobileMoneyProviderFilter = {
	countryCode?: string;
	activeOnly: boolean;
	searchQuery: string;
};

/** With a country, whether Social Income pays out through the provider there; without one, whether it does anywhere. */
export const isActiveProvider = ({ payoutCountryCodes }: MobileMoneyProviderGridItem, countryCode?: string) =>
	countryCode ? payoutCountryCodes.includes(countryCode) : payoutCountryCodes.length > 0;

export const filterMobileMoneyProviders = (
	providers: MobileMoneyProviderGridItem[],
	{ countryCode, activeOnly, searchQuery }: MobileMoneyProviderFilter,
) => {
	const searchTerms = normalizeSearchText(searchQuery).split(/\s+/).filter(Boolean);

	return providers.filter(
		(provider) =>
			(!countryCode || provider.countries.some(({ code }) => code === countryCode)) &&
			(!activeOnly || isActiveProvider(provider, countryCode)) &&
			searchTerms.every((term) =>
				normalizeSearchText(
					[provider.name, provider.operator, ...provider.countries.map(({ name }) => name)].join(' '),
				).includes(term),
			),
	);
};

// Active first is the default: the providers Social Income pays out through are what most visitors come for. By
// countries, the count decides before that, or the list would not read as sorted. With a country, active means
// active there, like the badge on the card
export const sortMobileMoneyProviders = (
	providers: MobileMoneyProviderGridItem[],
	sort: MobileMoneyProviderSort,
	lang: WebsiteLanguage,
	countryCode?: string,
) =>
	providers.toSorted(
		(a, b) =>
			(sort === 'countries' ? b.countries.length - a.countries.length : 0) ||
			(sort === 'name' ? 0 : Number(isActiveProvider(b, countryCode)) - Number(isActiveProvider(a, countryCode))) ||
			a.name.localeCompare(b.name, lang),
	);

// A card only has room for a few flags: the payout countries first
export const sortProviderCountries = (
	countries: { code: string; name: string }[],
	payoutCountryCodes: string[],
	lang: WebsiteLanguage,
) =>
	countries.toSorted(
		(a, b) =>
			Number(payoutCountryCodes.includes(b.code)) - Number(payoutCountryCodes.includes(a.code)) ||
			a.name.localeCompare(b.name, lang),
	);
