'use server';

import type {
	Campaign,
	Country,
	CountryProfile,
	Focus,
	Gallery,
	LocalPartner,
	MobileMoneyProvider,
	Person,
	Program,
	University,
	VolunteerOpportunity,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { buildPreviewCacheKey, setPreviewCache } from '@/lib/storyblok/preview/preview-cache';
import { verifyStoryblokPreviewToken } from '@/lib/storyblok/preview/preview-token';
import type { ISbStoryData } from '@storyblok/js';
import { revalidatePath } from 'next/cache';
import {
	getAllPersons,
	getCampaignBySlug,
	getCampaigns,
	getCircleLabels,
	getCountries,
	getCountryByIsoCode,
	getCountryProfiles,
	getFocusBySlug,
	getFocuses,
	getGalleriesByUuids,
	getLocalPartners,
	getMobileMoneyProviders,
	getPagelessFolderName,
	getPathsWithoutFooterDonationForm,
	getPerson,
	getPersonsByCountryOffice,
	getPersonsByUuids,
	getPrimaryRoleLabels,
	getProgramBySlug,
	getPrograms,
	getProjectLabels,
	getStoryTitle,
	getStoryWithFallback,
	getUniversities,
	getVolunteerOpportunities,
	getVolunteerOpportunity,
} from './storyblok-content.cache';
import {
	storyblokLanguageSchema,
	storyblokPreviewUpdateSchema,
	storyblokSlugInputSchema,
	storyblokStoryInputSchema,
	storyblokStringListInputSchema,
	storyblokUuidListInputSchema,
} from './storyblok-content.schemas';
import type { StoryTitleData } from './storyblok-content.types';

export const getStoryWithFallbackAction = async <T>(input: unknown): Promise<Result<T>> => {
	const parsed = storyblokStoryInputSchema.safeParse(input);

	return parsed.success
		? getStoryWithFallback<T>(parsed.data.storyPath, parsed.data.language)
		: resultFail('Invalid Storyblok story request');
};

export const getStoryTitleAction = async (input: unknown): Promise<Result<StoryTitleData>> => {
	const parsed = storyblokStoryInputSchema.safeParse(input);

	return parsed.success
		? getStoryTitle(parsed.data.storyPath, parsed.data.language)
		: resultFail('Invalid Storyblok story request');
};

export const getPagelessFolderNameAction = async (input: unknown): Promise<Result<string>> => {
	const parsed = storyblokStoryInputSchema.safeParse(input);

	return parsed.success
		? getPagelessFolderName(parsed.data.storyPath, parsed.data.language)
		: resultFail('Invalid Storyblok folder request');
};

export const getPathsWithoutFooterDonationFormAction = async (input: unknown): Promise<Result<string[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getPathsWithoutFooterDonationForm(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getProgramsAction = async (input: unknown): Promise<Result<ISbStoryData<Program>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getPrograms(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getCampaignsAction = async (input: unknown): Promise<Result<ISbStoryData<Campaign>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getCampaigns(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getCountriesAction = async (input: unknown): Promise<Result<ISbStoryData<Country>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getCountries(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getCountryByIsoCodeAction = async (input: unknown): Promise<Result<ISbStoryData<Country>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success
		? getCountryByIsoCode(parsed.data.slug, parsed.data.language)
		: resultFail('Invalid Storyblok country request');
};

export const getFocusesAction = async (input: unknown): Promise<Result<ISbStoryData<Focus>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getFocuses(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getLocalPartnersAction = async (input: unknown): Promise<Result<ISbStoryData<LocalPartner>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getLocalPartners(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getProgramBySlugAction = async (input: unknown): Promise<Result<ISbStoryData<Program>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success
		? getProgramBySlug(parsed.data.slug, parsed.data.language)
		: resultFail('Invalid Storyblok program request');
};

export const getCampaignBySlugAction = async (input: unknown): Promise<Result<ISbStoryData<Campaign>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success
		? getCampaignBySlug(parsed.data.slug, parsed.data.language)
		: resultFail('Invalid Storyblok campaign request');
};

export const getFocusBySlugAction = async (input: unknown): Promise<Result<ISbStoryData<Focus>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success
		? getFocusBySlug(parsed.data.slug, parsed.data.language)
		: resultFail('Invalid Storyblok focus request');
};

export const getPersonAction = async (input: unknown): Promise<Result<ISbStoryData<Person>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success ? getPerson(parsed.data.slug, parsed.data.language) : resultFail('Invalid Storyblok slug');
};

export const getPersonsByUuidsAction = async (input: unknown): Promise<Result<ISbStoryData<Person>[]>> => {
	const parsed = storyblokStringListInputSchema.safeParse(input);

	return parsed.success
		? getPersonsByUuids(parsed.data.language, parsed.data.values)
		: resultFail('Invalid Storyblok persons request');
};

export const getGalleriesByUuidsAction = async (input: unknown): Promise<Result<ISbStoryData<Gallery>[]>> => {
	const parsed = storyblokUuidListInputSchema.safeParse(input);

	return parsed.success
		? getGalleriesByUuids(parsed.data.language, parsed.data.values)
		: resultFail('Invalid Storyblok galleries request');
};

export const getPersonsByCountryOfficeAction = async (input: unknown): Promise<Result<ISbStoryData<Person>[]>> => {
	const parsed = storyblokStringListInputSchema.safeParse(input);

	return parsed.success
		? getPersonsByCountryOffice(parsed.data.language, parsed.data.values)
		: resultFail('Invalid Storyblok persons request');
};

export const getAllPersonsAction = async (input: unknown): Promise<Result<ISbStoryData<Person>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getAllPersons(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getUniversitiesAction = async (input: unknown): Promise<Result<ISbStoryData<University>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getUniversities(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getMobileMoneyProvidersAction = async (
	input: unknown,
): Promise<Result<ISbStoryData<MobileMoneyProvider>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getMobileMoneyProviders(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getCountryProfilesAction = async (input: unknown): Promise<Result<ISbStoryData<CountryProfile>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getCountryProfiles(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getVolunteerOpportunitiesAction = async (
	input: unknown,
): Promise<Result<ISbStoryData<VolunteerOpportunity>[]>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getVolunteerOpportunities(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getVolunteerOpportunityAction = async (input: unknown): Promise<Result<ISbStoryData<VolunteerOpportunity>>> => {
	const parsed = storyblokSlugInputSchema.safeParse(input);

	return parsed.success
		? getVolunteerOpportunity(parsed.data.slug, parsed.data.language)
		: resultFail('Invalid Storyblok slug');
};

export const getPrimaryRoleLabelsAction = async (input: unknown): Promise<Result<Record<string, string>>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getPrimaryRoleLabels(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getCircleLabelsAction = async (input: unknown): Promise<Result<Record<string, string>>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getCircleLabels(parsed.data) : resultFail('Invalid Storyblok language');
};

export const getProjectLabelsAction = async (input: unknown): Promise<Result<Record<string, string>>> => {
	const parsed = storyblokLanguageSchema.safeParse(input);

	return parsed.success ? getProjectLabels(parsed.data) : resultFail('Invalid Storyblok language');
};

export const updateStoryblokPreviewAction = async (input: unknown): Promise<Result<void>> => {
	const parsed = storyblokPreviewUpdateSchema.safeParse(input);
	if (!parsed.success) {
		return resultFail('Missing required preview parameters');
	}
	const { previewRoutePath, previewTimestamp, previewToken, story } = parsed.data;
	if (!verifyStoryblokPreviewToken(previewToken, previewTimestamp)) {
		return resultFail('Invalid preview token');
	}
	setPreviewCache(buildPreviewCacheKey(previewToken, previewRoutePath), story);
	revalidatePath(previewRoutePath);
	await Promise.resolve();

	return resultOk(undefined);
};
