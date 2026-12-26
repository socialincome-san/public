import type { Result } from '@/lib/result';
import { cacheResult, PAGE_REVALIDATE_SECONDS } from '@/lib/result-cache';
import { STORYBLOK_CACHE_TAG } from '@/modules/storyblok-content/storyblok-content.cache';
import { cacheLife, cacheTag } from 'next/cache';
import * as service from './transparency.service';
import {
	type SelectionFunnelStats,
	type TransparencyCountriesData,
	type TransparencyFinancialPeriod,
	type TransparencySummaryData,
} from './transparency.types';

export const TRANSPARENCY_CACHE_TAG = 'transparency';

export const getTotalContributionsChf = async (financialPeriod?: TransparencyFinancialPeriod): Promise<Result<number>> => {
	'use cache';
	cacheTag(TRANSPARENCY_CACHE_TAG);

	return cacheResult(service.getTotalContributionsChf(financialPeriod));
};

export const getTransparencySummary = async (
	financialPeriod?: TransparencyFinancialPeriod,
): Promise<Result<TransparencySummaryData>> => {
	'use cache';
	cacheTag(TRANSPARENCY_CACHE_TAG);

	return cacheResult(service.getTransparencySummary(financialPeriod));
};

export const getRunwayMonths = async (): Promise<Result<number>> => {
	'use cache';
	cacheTag(TRANSPARENCY_CACHE_TAG);

	return cacheResult(service.getRunwayMonths());
};

export const getContributionsByCountryData = async (
	limit?: number,
	financialPeriod?: TransparencyFinancialPeriod,
): Promise<Result<TransparencyCountriesData>> => {
	'use cache';
	cacheTag(TRANSPARENCY_CACHE_TAG);

	return cacheResult(service.getContributionsByCountryData(limit, financialPeriod));
};

export const getSelectionFunnelStats = async (language: string): Promise<Result<SelectionFunnelStats>> => {
	'use cache';
	cacheTag(TRANSPARENCY_CACHE_TAG, STORYBLOK_CACHE_TAG);

	const result = await service.getSelectionFunnelStats(language);
	// A number that failed to load is null in a successful result; like a failure, it is tried again within minutes
	if (result.success && !Object.values(result.data).includes(null)) {
		cacheLife({ revalidate: PAGE_REVALIDATE_SECONDS });
	} else {
		cacheLife('minutes');
	}

	return result;
};
