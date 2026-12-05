import { getCountryIsoCode } from '@/components/storyblok/country/country.utils';
import { type CountryCode } from '@/generated/prisma/enums';
import { getVisitorCountry } from '@/lib/geo/visitor-geo';
import { getSafeNumberFormatLocale, type WebsiteLanguage } from '@/lib/i18n/utils';
import { toCountryCode } from '@/lib/types/country';
import { getCountryStatisticsAction } from '@/modules/countries/country.actions';
import type { CountryStatisticEntry } from '@/modules/countries/country.types';
import { getCountriesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { getContributionsByCountryDataAction } from '@/modules/transparency/transparency.actions';
import { cookies, headers } from 'next/headers';
import { CountryStatisticsClient, type CountryStatisticsMetricDefinition } from './country-statistics-client';
import {
	FALLBACK_DONOR_COUNTRY_CODES,
	FALLBACK_VISITOR_COUNTRY_CODE,
	resolveInitialComparisonCodes,
	type CountryStatisticValues,
} from './country-statistics.utils';

type Props = {
	countryIsoCode: string;
	countryName: string;
	lang: WebsiteLanguage;
};

const resolveVisitorCountryCode = async (): Promise<CountryCode> =>
	getVisitorCountry({ headers: await headers(), cookies: await cookies() }) ?? FALLBACK_VISITOR_COUNTRY_CODE;

const toStatisticValueMap = (entries: CountryStatisticEntry[]): CountryStatisticValues => {
	const values: CountryStatisticValues = {
		population: null,
		growthRate: null,
		literacyRate: null,
		povertyLevel: null,
		lifeExpectancy: null,
	};
	for (const entry of entries) {
		values[entry.key] = entry.value;
	}

	return values;
};

export const CountryStatistics = async ({ countryIsoCode, countryName, lang }: Props) => {
	const normalizedCountryIsoCode = toCountryCode(countryIsoCode);
	if (!normalizedCountryIsoCode) {
		return null;
	}

	const visitorCountryCode = await resolveVisitorCountryCode();
	const initialComparisonCodes = resolveInitialComparisonCodes(normalizedCountryIsoCode, visitorCountryCode);
	const initialComparisonCode = initialComparisonCodes[0] ?? null;

	const [programStatsResult, visitorStatsResult, storyblokCountriesResult, contributionsResult] = await Promise.all([
		getCountryStatisticsAction({ countryCode: normalizedCountryIsoCode }),
		initialComparisonCode ? getCountryStatisticsAction({ countryCode: initialComparisonCode }) : Promise.resolve(null),
		getCountriesAction(lang),
		getContributionsByCountryDataAction({ limit: 8, financialPeriod: { kind: 'all-time' } }),
	]);

	const programEntries = programStatsResult.success ? programStatsResult.data : [];
	const visibleEntries = programEntries.filter((entry) => entry.value !== null);
	if (visibleEntries.length === 0) {
		return null;
	}

	const metrics: CountryStatisticsMetricDefinition[] = visibleEntries.map(({ key, labelKey, format }) => ({
		key,
		labelKey,
		format,
	}));

	const initialStatsByCode: Partial<Record<CountryCode, CountryStatisticValues>> = {
		[normalizedCountryIsoCode]: toStatisticValueMap(programEntries),
	};
	if (initialComparisonCode && visitorStatsResult?.success) {
		initialStatsByCode[initialComparisonCode] = toStatisticValueMap(visitorStatsResult.data);
	}

	const programCountryCodes: CountryCode[] = storyblokCountriesResult.success
		? [
				...new Set(
					storyblokCountriesResult.data
						.map((country) => toCountryCode(getCountryIsoCode(country.content)))
						.filter((code): code is CountryCode => code !== null && code !== normalizedCountryIsoCode),
				),
			]
		: [];

	const rawDonorCodes = contributionsResult.success
		? contributionsResult.data.segments
				.map((segment) => segment.countryCode)
				.filter((code): code is CountryCode => code !== null)
		: [];

	const donorCountryCodes =
		rawDonorCodes.length > 0
			? rawDonorCodes
			: FALLBACK_DONOR_COUNTRY_CODES.filter((code) => code !== normalizedCountryIsoCode);

	return (
		<CountryStatisticsClient
			programCountryCode={normalizedCountryIsoCode}
			programCountryName={countryName}
			initialComparisonCodes={initialComparisonCodes}
			initialStatsByCode={initialStatsByCode}
			metrics={metrics}
			programCountryCodes={programCountryCodes}
			donorCountryCodes={donorCountryCodes}
			locale={getSafeNumberFormatLocale(lang)}
		/>
	);
};
