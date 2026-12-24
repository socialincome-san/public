import type { CountryCode } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import { cacheResult } from '@/lib/result-cache';
import { cacheLife, cacheTag } from 'next/cache';
import * as service from './country.service';
import {
	COUNTRY_CACHE_TAG,
	type CountryEligibilityRow,
	type CountryPageStats,
	type CountryStatisticRow,
	type PublicCountryStatsMap,
} from './country.types';

export const getCountryPageStats = async (isoCode: string): Promise<Result<CountryPageStats>> => {
	'use cache';
	cacheTag(COUNTRY_CACHE_TAG);

	return cacheResult(service.getCountryPageStats(isoCode));
};

export const getCountryAverageMonthlyIncome = async (isoCode: CountryCode): Promise<Result<number | null>> => {
	'use cache';
	cacheTag(COUNTRY_CACHE_TAG);

	return cacheResult(service.getCountryAverageMonthlyIncome(isoCode));
};

export const getPublicCountryStatsByIsoCodes = async (isoCodes: string[]): Promise<Result<PublicCountryStatsMap>> => {
	'use cache';
	cacheTag(COUNTRY_CACHE_TAG);

	return cacheResult(service.getPublicCountryStatsByIsoCodes(isoCodes));
};

export const getCountryStatisticsComparison = async (
	countryCode: CountryCode,
	visitorCountryCode: CountryCode,
): Promise<Result<CountryStatisticRow[]>> => {
	'use cache';
	cacheTag(COUNTRY_CACHE_TAG);

	return cacheResult(service.getCountryStatisticsComparison(countryCode, visitorCountryCode));
};

export const getCountryEligibility = async (): Promise<Result<CountryEligibilityRow[]>> => {
	'use cache';
	cacheLife('hours');
	cacheTag(COUNTRY_CACHE_TAG);

	return cacheResult(service.getCountryEligibility());
};
