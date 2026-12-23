import { blockMargins } from '@/components/content-blocks/block-margins';
import { getSelectedArticles, type ArticleSelection } from '@/components/journal/get-selected-articles';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteJournalArticleLink,
	getArticleTitle,
	getStoryblokImageObjectPosition,
} from '@/lib/storyblok/storyblok-utils';
import { cn } from '@socialincome/design-system/cn';
import { TeaserCarousel } from '@socialincome/design-system/data-display/teaser-carousel/teaser-carousel';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

// Mirrors the `articleCollection` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type ArticleCollectionBlok = ArticleSelection & {
	heading?: string;
	// How many columns of the journal's article grid the collection covers
	width?: '' | 'twoColumns' | 'threeColumns';
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'articleCollection';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

// Editors decide how many articles they select; a tag, type or author could match any number
const AUTOMATIC_LIMIT = 5;

type Props = {
	blok: ArticleCollectionBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
	// The article the block sits in, which it does not show
	currentArticleUuid?: string;
};

export const ArticleCollectionBlock = async ({ blok, lang, currency, placement = 'page', currentArticleUuid }: Props) => {
	const [t, allArticles] = await Promise.all([getTranslations('website-journal'), getSelectedArticles(blok, lang)]);
	const otherArticles = allArticles.filter((article) => article.uuid !== currentArticleUuid);
	const articles = blok.articlesDisplayMode === 'selected' ? otherArticles : otherArticles.slice(0, AUTOMATIC_LIMIT);

	if (!articles.length) {
		return null;
	}

	const collection = (
		<>
			{blok.heading ? (
				<div className="mb-8 md:mb-10">
					<SectionHeading align="left">
						<StoryblokMarkdown>{blok.heading}</StoryblokMarkdown>
					</SectionHeading>
				</div>
			) : null}
			<TeaserCarousel
				label={t('collection.label')}
				items={articles.map((article) => {
					const { image } = article.content;
					const title = getArticleTitle(article);

					return {
						id: article.uuid,
						title,
						href: createWebsiteJournalArticleLink(article.slug, lang, currency),
						image: image?.filename
							? { src: image.filename, objectPosition: getStoryblokImageObjectPosition(image) }
							: undefined,
						selectLabel: t('collection.show', { title }),
					};
				})}
				linkLabel={t('collection.read')}
				previousLabel={t('collection.previous')}
				nextLabel={t('collection.next')}
			/>
		</>
	);

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the heading and links
		return (
			<div className="not-prose my-8" {...storyblokEditable(blok)}>
				{collection}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{/* The width follows the space the block gets: a page has three columns, a column of a two-column block has not */}
			<div className="@container">
				{/* Two of three columns and the gap between them, in line with the article cards */}
				<div className={cn(blok.width === 'twoColumns' && '@4xl:w-[calc((100%-3rem)/3*2+1.5rem)]')}>{collection}</div>
			</div>
		</BlockWrapper>
	);
};
