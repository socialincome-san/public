import type { WebsiteCurrency } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import { cacheResult } from '@/lib/result-cache';
import { cacheTag } from 'next/cache';
import type { CommunityPage } from './community.schemas';
import * as service from './community.service';
import {
	COMMUNITY_CACHE_TAG,
	type CommunityPanelData,
	type PersonAssessment,
	type PersonContribution,
	type PersonDocument,
} from './community.types';

export const getCommunityPanelData = async (
	page: CommunityPage,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<CommunityPanelData | null>> => {
	'use cache';
	cacheTag(COMMUNITY_CACHE_TAG);

	return cacheResult(service.getCommunityPanelData(page, language, currency));
};

export const getPersonContributions = async (
	personUuid: string,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<PersonContribution[]>> => {
	'use cache';
	cacheTag(COMMUNITY_CACHE_TAG);

	return cacheResult(service.getPersonContributions(personUuid, language, currency));
};

export const getPersonAssessments = async (
	personUuid: string,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<PersonAssessment[]>> => {
	'use cache';
	cacheTag(COMMUNITY_CACHE_TAG);

	return cacheResult(service.getPersonAssessments(personUuid, language, currency));
};

export const getPersonDocuments = async (personUuid: string, language: string): Promise<Result<PersonDocument[]>> => {
	'use cache';
	cacheTag(COMMUNITY_CACHE_TAG);

	return cacheResult(service.getPersonDocuments(personUuid, language));
};
