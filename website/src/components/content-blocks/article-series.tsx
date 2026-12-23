import { blockMargins } from '@/components/content-blocks/block-margins';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import { toStackPerson } from '@/components/storyblok/journal/article-authors';
import type { Article } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteJournalArticleLink,
	formatArticleAuthorNames,
	getArticleAuthors,
	getArticleTitle,
} from '@/lib/storyblok/storyblok-utils';
import { getSeriesArticlesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { SeriesArticle } from '@/modules/storyblok-content/storyblok-content.types';
import { SeriesCard } from '@socialincome/design-system/data-display/series-card/series-card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import type { ISbStoryData } from '@storyblok/js';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

// Mirrors the `articleSeries` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type ArticleSeriesBlok = {
	heading: string;
	lead?: string;
	introductionArticle?: ISbStoryData<Article> | string;
	articles?: (ISbStoryData<Article> | string)[];
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'articleSeries';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: ArticleSeriesBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
};

// An empty story picker holds '' or null
const loadArticles = async (language: WebsiteLanguage, stories: (ISbStoryData<Article> | string | null | undefined)[]) => {
	const values = stories.flatMap((story) => (typeof story === 'string' ? story : story?.uuid) ?? []).filter(Boolean);
	const result = await getSeriesArticlesAction({ language, values });

	return result.success ? result.data : [];
};

export const ArticleSeriesBlock = async ({ blok, lang, currency, placement = 'page' }: Props) => {
	const [t, articles, [introduction]] = await Promise.all([
		getTranslations('website-journal'),
		loadArticles(lang, blok.articles ?? []),
		loadArticles(lang, [blok.introductionArticle]),
	]);

	if (!articles.length) {
		return null;
	}

	const toItem = (entry: SeriesArticle) => {
		if (entry.status === 'upcoming') {
			return { id: entry.uuid, title: entry.title };
		}
		const { article } = entry;
		const authors = getArticleAuthors(article.content);

		return {
			id: article.uuid,
			title: getArticleTitle(article),
			description: article.content.leadText,
			byline: { people: authors.map(toStackPerson), label: formatArticleAuthorNames(authors, lang) },
			href: createWebsiteJournalArticleLink(article.slug, lang, currency),
		};
	};
	const publishedCount = articles.filter(({ status }) => status === 'published').length;

	const series = (
		<SeriesCard
			label={t('series.label')}
			title={<StoryblokMarkdown>{blok.heading}</StoryblokMarkdown>}
			description={blok.lead}
			items={articles.map(toItem)}
			introduction={
				introduction?.status === 'published'
					? {
							label: t('series.introduction'),
							href: createWebsiteJournalArticleLink(introduction.article.slug, lang, currency),
						}
					: undefined
			}
			progressLabel={
				publishedCount < articles.length
					? t('series.progress', { published: publishedCount, total: articles.length })
					: undefined
			}
			linkLabel={t('series.read')}
			upcomingLabel={t('series.upcoming')}
		/>
	);

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the heading and list, `data-own-link-styles` its link styles
		// off the buttons
		return (
			<div className="not-prose my-8" data-own-link-styles {...storyblokEditable(blok)}>
				{series}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{series}
		</BlockWrapper>
	);
};
