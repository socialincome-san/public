'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import {
	countryCreateInputSchema,
	countryIdSchema,
	countryIsoCodesSchema,
	countryPageIsoCodeSchema,
	countryStatisticsComparisonSchema,
	countryTableQuerySchema,
	countryUpdateInputSchema,
} from '@/modules/countries/country.schemas';
import {
	createCountry,
	deleteCountry,
	getCountry,
	getPaginatedCountryTableView,
	getProgramCountryFeasibility,
	updateCountry,
} from '@/modules/countries/country.service';
import {
	COUNTRY_CACHE_TAG,
	type CountryEligibilityRow,
	type CountryPageStats,
	type CountryPaginatedTableView,
	type CountryPayload,
	type CountryStatisticRow,
	type ProgramCountryFeasibilityView,
	type PublicCountryStatsMap,
} from '@/modules/countries/country.types';
import { revalidatePath, updateTag } from 'next/cache';
import {
	getCountryEligibility,
	getCountryPageStats,
	getCountryStatisticsComparison,
	getPublicCountryStatsByIsoCodes,
} from './country.cache';

const REVALIDATE_PATH = '/portal/admin/countries';

export const getCountryTableViewAction = async (query: unknown): Promise<Result<CountryPaginatedTableView>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedQuery = countryTableQuerySchema.safeParse(query);

	return parsedQuery.success
		? getPaginatedCountryTableView(sessionResult.data.id, parsedQuery.data)
		: resultFail('Invalid country query.');
};

export const createCountryAction = async (input: unknown): Promise<Result<CountryPayload>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedInput = countryCreateInputSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	const result = await createCountry(sessionResult.data, parsedInput.data);
	revalidatePath(REVALIDATE_PATH);
	if (result.success) {
		updateTag(COUNTRY_CACHE_TAG);
	}

	return result;
};

export const updateCountryAction = async (input: unknown): Promise<Result<CountryPayload>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedInput = countryUpdateInputSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	const result = await updateCountry(sessionResult.data, parsedInput.data);
	revalidatePath(REVALIDATE_PATH);
	if (result.success) {
		updateTag(COUNTRY_CACHE_TAG);
	}

	return result;
};

export const deleteCountryAction = async (input: unknown): Promise<Result<{ id: string }>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedInput = countryIdSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	const result = await deleteCountry(sessionResult.data, parsedInput.data);
	revalidatePath(REVALIDATE_PATH);
	if (result.success) {
		updateTag(COUNTRY_CACHE_TAG);
	}

	return result;
};

export const getCountryAction = async (input: unknown): Promise<Result<CountryPayload>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedInput = countryIdSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	return getCountry(sessionResult.data.id, parsedInput.data);
};

export const getProgramCountryFeasibilityAction = async (): Promise<Result<ProgramCountryFeasibilityView>> =>
	getProgramCountryFeasibility();

export const getCountryEligibilityAction = async (): Promise<Result<CountryEligibilityRow[]>> => getCountryEligibility();

export const getCountryPageStatsAction = async (input: unknown): Promise<Result<CountryPageStats>> => {
	const parsedInput = countryPageIsoCodeSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid country code');
	}

	return getCountryPageStats(parsedInput.data);
};

export const getPublicCountryStatsByIsoCodesAction = async (input: unknown): Promise<Result<PublicCountryStatsMap>> => {
	const parsedInput = countryIsoCodesSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	return getPublicCountryStatsByIsoCodes(parsedInput.data);
};

export const getCountryStatisticsComparisonAction = async (input: unknown): Promise<Result<CountryStatisticRow[]>> => {
	const parsedInput = countryStatisticsComparisonSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	return getCountryStatisticsComparison(parsedInput.data.countryCode, parsedInput.data.visitorCountryCode);
};
