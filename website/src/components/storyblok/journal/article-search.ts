import {
	getArticleAuthors,
	getArticleTitle,
	getArticleTypeLabel,
	getPersonDisplayName,
} from '@/lib/storyblok/storyblok-utils';
import { normalizeSearchText } from '@/lib/utils/string-utils';
import type { JournalArticle } from '@/modules/journal/journal.types';
import type { ISbStoryData } from '@storyblok/js';

/** Everything a visitor can search an article by: title, lead text, authors, tags and article type. */
export const getArticleSearchText = (article: ISbStoryData<JournalArticle>) =>
	normalizeSearchText(
		[
			getArticleTitle(article),
			article.content.leadText,
			...getArticleAuthors(article.content).map(getPersonDisplayName),
			...(article.content.tags ?? []).map((tag) => tag.content?.value),
			getArticleTypeLabel(article.content.type),
		]
			.filter(Boolean)
			.join(' '),
	);

/** Every word of the query has to occur in the text; an empty query matches everything. */
export const matchesArticleSearch = (searchText: string, query: string) =>
	normalizeSearchText(query)
		.split(/\s+/)
		.filter(Boolean)
		.every((word) => searchText.includes(word));
