import type { CountryCode } from '@/generated/prisma/enums';
import type { MobileMoneyProvider } from '@/generated/storyblok/types/109655/storyblok-components';
import { toCountryCode } from '@/lib/types/country';
import type { ISbStoryData } from '@storyblok/js';

export type MobileMoneyProviderStory = ISbStoryData<MobileMoneyProvider>;

const toCountryCodes = (values: (string | number)[] | undefined): CountryCode[] => [
	...new Set((values ?? []).flatMap((value) => toCountryCode(String(value)) ?? [])),
];

/** The countries in which Social Income pays recipients through the provider. One or more make the provider active. */
export const getProviderPayoutCountryCodes = ({ payoutCountries }: MobileMoneyProvider) => toCountryCodes(payoutCountries);

/** Every country of the provider. A payout country counts even when the editor did not also select it as a country. */
export const getProviderCountryCodes = ({ countries, payoutCountries }: MobileMoneyProvider) =>
	toCountryCodes([...(countries ?? []), ...(payoutCountries ?? [])]);

// prettier-ignore
const AFRICAN_COUNTRY_CODES: ReadonlySet<CountryCode> = new Set<CountryCode>([
	'AO', 'BF', 'BI', 'BJ', 'BW', 'CD', 'CF', 'CG', 'CI', 'CM', 'CV', 'DJ', 'DZ', 'EG', 'ER', 'ET', 'GA', 'GH',
	'GM', 'GN', 'GQ', 'GW', 'KE', 'KM', 'LR', 'LS', 'LY', 'MA', 'MG', 'ML', 'MR', 'MU', 'MW', 'MZ', 'NA', 'NE',
	'NG', 'RW', 'SC', 'SD', 'SL', 'SN', 'SO', 'SS', 'ST', 'SZ', 'TD', 'TG', 'TN', 'TZ', 'UG', 'ZA', 'ZM', 'ZW',
]);

export const isAfricanCountry = (countryCode: CountryCode) => AFRICAN_COUNTRY_CODES.has(countryCode);

// The small mark where there is one: a wide logo is hard to read at the size of a card
export const getProviderLogo = ({ logoIcon, logo }: MobileMoneyProvider) =>
	// An emptied asset field keeps an empty filename
	[logoIcon, logo].find((asset) => asset?.filename);

export const getProviderIconSrc = (provider: MobileMoneyProvider) => getProviderLogo(provider)?.filename ?? undefined;

/**
 * The other providers whose wallets a payout through an interoperable provider reaches: those present in its payout
 * countries, each with the payout countries it shares.
 */
export const getInteroperableWallets = <T extends { uuid: string; content: MobileMoneyProvider }>(
	provider: T,
	providers: T[],
	language: string,
) => {
	const payoutCountryCodes = provider.content.interoperable ? getProviderPayoutCountryCodes(provider.content) : [];

	return providers
		.filter(({ uuid }) => uuid !== provider.uuid)
		.map((other) => ({
			provider: other,
			countryCodes: getProviderCountryCodes(other.content).filter((code) => payoutCountryCodes.includes(code)),
		}))
		.filter(({ countryCodes }) => countryCodes.length > 0)
		.toSorted((a, b) => a.provider.content.title.localeCompare(b.provider.content.title, language));
};

/** The providers before and after one, alphabetically by name. The list wraps around at both ends. */
export const getProviderNeighbors = <T extends { uuid: string; content: { title: string } }>(
	providers: T[],
	uuid: string,
	language: string,
) => {
	const sorted = providers.toSorted(
		(left, right) => left.content.title.localeCompare(right.content.title, language) || left.uuid.localeCompare(right.uuid),
	);
	const index = sorted.findIndex((provider) => provider.uuid === uuid);
	const previous = sorted[(index - 1 + sorted.length) % sorted.length];
	const next = sorted[(index + 1) % sorted.length];

	return index === -1 || sorted.length < 2 || !previous || !next ? null : { previous, next };
};

/**
 * The country whose map and description show: the one asked for, else the one Social Income pays out in, else the
 * only one. A provider in several countries without payouts shows none until the visitor picks one.
 */
export const selectProviderCountry = (
	countryCodes: CountryCode[],
	payoutCountryCodes: CountryCode[],
	requested: string | undefined,
): CountryCode | undefined => {
	const requestedCode = toCountryCode(requested);
	if (requestedCode && countryCodes.includes(requestedCode)) {
		return requestedCode;
	}

	return payoutCountryCodes[0] ?? (countryCodes.length === 1 ? countryCodes[0] : undefined);
};
