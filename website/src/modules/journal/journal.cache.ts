import type { Result } from '@/lib/result';
import { cacheResult } from '@/lib/result-cache';
import type { JournalRssArticle } from '@/lib/storyblok/journal-rss';
import type { ISbStoryData } from '@storyblok/js';
import { cacheLife, cacheTag } from 'next/cache';
import * as service from './journal.service';
import {
	JOURNAL_CACHE_TAG,
	type JournalArticle,
	type JournalArticlePageData,
	type JournalOverviewPageData,
	type JournalOverviewRequest,
	type JournalPageRequest,
	type JournalPerson,
	type JournalPersonPageData,
	type JournalPersonPageRequest,
} from './journal.types';

export const getJournalOverviewPageData = async (
	request: JournalOverviewRequest,
): Promise<Result<JournalOverviewPageData>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalOverviewPageData(request));
};

export const getJournalArticlePageData = async (request: JournalPageRequest): Promise<Result<JournalArticlePageData>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticlePageData(request));
};

export const getJournalAuthorArticleCounts = async (authorIds: string[]): Promise<Result<Record<string, number>>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalAuthorArticleCounts(authorIds));
};

export const getJournalPersonPageData = async (
	request: JournalPersonPageRequest,
): Promise<Result<JournalPersonPageData>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	const result = await cacheResult(service.getJournalPersonPageData(request));
	if (result.success && result.data.campaignsUnavailable) {
		// The shorter lifetime wins over the one cacheResult set
		cacheLife('minutes');
	}

	return result;
};

export const getJournalArticle = async (language: string, slug: string): Promise<Result<ISbStoryData<JournalArticle>>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticle(language, slug));
};

export const getJournalPerson = async (language: string, slug: string): Promise<Result<ISbStoryData<JournalPerson>>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalPerson(language, slug));
};

export const getLatestJournalArticles = async (language: string): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getLatestJournalArticles(language));
};

export const getPublishedJournalArticles = async (language: string): Promise<Result<JournalRssArticle[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getPublishedJournalArticles(language));
};

export const getJournalArticlesByUuids = async (
	language: string,
	articleUuids: string[],
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticlesByUuids(language, articleUuids));
};

export const getJournalArticlesByTag = async (
	language: string,
	tagUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticlesByTag(language, tagUuid));
};

export const getJournalArticlesByArticleType = async (
	language: string,
	articleTypeUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticlesByArticleType(language, articleTypeUuid));
};

export const getJournalArticlesByAuthor = async (
	language: string,
	authorUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	'use cache';
	cacheTag(JOURNAL_CACHE_TAG);

	return cacheResult(service.getJournalArticlesByAuthor(language, authorUuid));
};
