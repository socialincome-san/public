'use server';

import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, type Result } from '@/lib/result';
import type {
	JournalArticlePageData,
	JournalOverviewPageData,
	JournalPersonPageData,
} from '@/modules/journal/journal.types';
import type { ResolvedArticle } from '@/modules/storyblok-content/storyblok-content.types';
import type { ISbStoryData } from '@storyblok/js';
import {
	getJournalArticle,
	getJournalArticlePageData,
	getJournalArticlesByArticleType,
	getJournalArticlesByAuthor,
	getJournalArticlesByTag,
	getJournalArticlesByUuids,
	getJournalAuthorArticleCounts,
	getJournalOverviewPageData,
	getJournalPerson,
	getJournalPersonPageData,
	getLatestJournalArticles,
} from './journal.cache';
import {
	journalArticleRequestSchema,
	journalArticlesByArticleTypeRequestSchema,
	journalArticlesByAuthorRequestSchema,
	journalArticlesByTagRequestSchema,
	journalArticlesByUuidsRequestSchema,
	journalAuthorArticleCountsRequestSchema,
	journalLanguageRequestSchema,
	journalOverviewRequestSchema,
	journalPageRequestSchema,
	journalPersonPageRequestSchema,
} from './journal.schemas';

export const getJournalOverviewPageDataAction = async (input: unknown): Promise<Result<JournalOverviewPageData>> => {
	const parsed = journalOverviewRequestSchema.safeParse(input);

	return parsed.success ? getJournalOverviewPageData(parsed.data) : resultFail('Invalid journal overview request');
};

export const getJournalArticlePageDataAction = async (input: unknown): Promise<Result<JournalArticlePageData>> => {
	const parsed = journalPageRequestSchema.safeParse(input);

	return parsed.success ? getJournalArticlePageData(parsed.data) : resultFail('Invalid journal article request');
};

export const getJournalAuthorArticleCountsAction = async (input: unknown): Promise<Result<Record<string, number>>> => {
	const parsed = journalAuthorArticleCountsRequestSchema.safeParse(input);

	return parsed.success
		? getJournalAuthorArticleCounts(parsed.data.authorIds)
		: resultFail('Invalid journal author request');
};

export const getJournalPersonPageDataAction = async (input: unknown): Promise<Result<JournalPersonPageData>> => {
	const parsed = journalPersonPageRequestSchema.safeParse(input);

	return parsed.success ? getJournalPersonPageData(parsed.data) : resultFail('Invalid journal person request');
};

export const getJournalArticleAction = async (input: unknown): Promise<Result<ISbStoryData<ResolvedArticle>>> => {
	const parsed = journalArticleRequestSchema.safeParse(input);

	return parsed.success
		? getJournalArticle(parsed.data.language, parsed.data.slug)
		: resultFail('Invalid journal article request');
};

export const getJournalPersonAction = async (input: unknown): Promise<Result<ISbStoryData<Person>>> => {
	const parsed = journalArticleRequestSchema.safeParse(input);

	return parsed.success
		? getJournalPerson(parsed.data.language, parsed.data.slug)
		: resultFail('Invalid journal person request');
};

export const getLatestJournalArticlesAction = async (input: unknown): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const parsed = journalLanguageRequestSchema.safeParse(input);

	return parsed.success ? getLatestJournalArticles(parsed.data) : resultFail('Invalid journal language');
};

export const getJournalArticlesByUuidsAction = async (input: unknown): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const parsed = journalArticlesByUuidsRequestSchema.safeParse(input);

	return parsed.success
		? getJournalArticlesByUuids(parsed.data.language, parsed.data.articleUuids)
		: resultFail('Invalid journal articles request');
};

export const getJournalArticlesByTagAction = async (input: unknown): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const parsed = journalArticlesByTagRequestSchema.safeParse(input);

	return parsed.success
		? getJournalArticlesByTag(parsed.data.language, parsed.data.tagUuid)
		: resultFail('Invalid journal articles request');
};

export const getJournalArticlesByArticleTypeAction = async (
	input: unknown,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const parsed = journalArticlesByArticleTypeRequestSchema.safeParse(input);

	return parsed.success
		? getJournalArticlesByArticleType(parsed.data.language, parsed.data.articleTypeUuid)
		: resultFail('Invalid journal articles request');
};

export const getJournalArticlesByAuthorAction = async (input: unknown): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const parsed = journalArticlesByAuthorRequestSchema.safeParse(input);

	return parsed.success
		? getJournalArticlesByAuthor(parsed.data.language, parsed.data.authorUuid)
		: resultFail('Invalid journal articles request');
};
