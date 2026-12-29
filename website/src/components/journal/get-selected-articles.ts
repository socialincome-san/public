import type { Article, ArticleType, Person, Tag } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import {
	getJournalArticlesByArticleTypeAction,
	getJournalArticlesByAuthorAction,
	getJournalArticlesByTagAction,
	getJournalArticlesByUuidsAction,
	getLatestJournalArticlesAction,
} from '@/modules/journal/journal.actions';
import type { ISbStoryData } from '@storyblok/js';

// The fields with which editors choose articles, shared by the blocks that show some
export type ArticleSelection = {
	articlesDisplayMode: 'latest' | 'selected' | 'tag' | 'articleType' | 'author';
	selectedArticles?: (ISbStoryData<Article> | string)[];
	selectedTag?: ISbStoryData<Tag> | string;
	selectedArticleType?: ISbStoryData<ArticleType> | string;
	selectedAuthor?: ISbStoryData<Person> | string;
};

// A story picker holds the story's UUID, or the resolved story when relations are resolved.
const getStoryUuid = <T>(story: ISbStoryData<T> | string | undefined) => (typeof story === 'string' ? story : story?.uuid);

export const getSelectedArticles = async (blok: ArticleSelection, lang: WebsiteLanguage) => {
	switch (blok.articlesDisplayMode) {
		case 'selected': {
			const articleUuids = [
				...new Set((blok.selectedArticles ?? []).flatMap((article) => getStoryUuid(article) ?? []).filter(Boolean)),
			];
			if (!articleUuids.length) {
				return [];
			}

			const selectedResult = await getJournalArticlesByUuidsAction({ language: lang, articleUuids });

			return selectedResult.success ? selectedResult.data : [];
		}
		case 'tag': {
			const tagUuid = getStoryUuid(blok.selectedTag);
			if (!tagUuid) {
				return [];
			}

			const tagResult = await getJournalArticlesByTagAction({ language: lang, tagUuid });

			return tagResult.success ? tagResult.data : [];
		}
		case 'articleType': {
			const articleTypeUuid = getStoryUuid(blok.selectedArticleType);
			if (!articleTypeUuid) {
				return [];
			}

			const articleTypeResult = await getJournalArticlesByArticleTypeAction({ language: lang, articleTypeUuid });

			return articleTypeResult.success ? articleTypeResult.data : [];
		}
		case 'author': {
			const authorUuid = getStoryUuid(blok.selectedAuthor);
			if (!authorUuid) {
				return [];
			}

			const authorResult = await getJournalArticlesByAuthorAction({ language: lang, authorUuid });

			return authorResult.success ? authorResult.data : [];
		}
		default: {
			const latestResult = await getLatestJournalArticlesAction(lang);

			return latestResult.success ? latestResult.data : [];
		}
	}
};
