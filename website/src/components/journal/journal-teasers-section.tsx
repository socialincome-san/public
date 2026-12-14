import { toStackPerson } from '@/components/storyblok/journal/article-authors';
import { JournalArticleCard } from '@/components/storyblok/journal/article-card';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsiteBasePath } from '@/lib/i18n/utils';
import {
	createWebsiteJournalArticleLink,
	createWebsiteJournalPath,
	formatArticleAuthorNames,
	formatStoryblokUrl,
	getArticleAuthors,
	getArticleTitle,
} from '@/lib/storyblok/storyblok-utils';
import type { JournalArticle } from '@/modules/journal/journal.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { LinkCard } from '@socialincome/design-system/data-display/link-card/link-card';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import type { ISbStoryData } from '@storyblok/js';
import Link from 'next/link';
import type { ReactNode } from 'react';

const SMALL_IMAGE_SIZE = 128;

export type JournalTeasersCardSize = 'featured' | 'small' | 'medium';

type Props = {
	articles: ISbStoryData<JournalArticle>[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	heading?: ReactNode;
	// Featured is one large card next to two medium ones
	cardSize?: JournalTeasersCardSize;
	// Without a label there is no button to the journal
	journalCtaLabel?: string;
	videoLabel: string;
};

// The cards keep the width of a column and a row that is not full is centered
const cardWidths = {
	small: 'w-full @xl:w-[calc((100%-1rem)/2)] @4xl:w-[calc((100%-2rem)/3)]',
	medium: 'w-full @4xl:w-[calc((100%-2rem)/2)]',
};

export const JournalTeasersSection = ({
	articles,
	lang,
	currency,
	heading,
	cardSize = 'featured',
	journalCtaLabel,
	videoLabel,
}: Props) => {
	const [featuredArticle, ...secondaryArticles] = articles;
	const hasSecondaryArticles = secondaryArticles.length > 0;

	return (
		// The columns follow the space the section gets: a page is wide, the text column of an article is not
		<div className="@container">
			{heading || journalCtaLabel ? (
				<div className="mb-8 flex flex-col justify-between gap-4 md:mb-10 md:flex-row md:items-center">
					{heading ? <SectionHeading align="left">{heading}</SectionHeading> : null}
					{journalCtaLabel ? (
						<div>
							<Button variant="outline" asChild>
								<Link href={`${getWebsiteBasePath(lang, currency)}/journal`}>{journalCtaLabel}</Link>
							</Button>
						</div>
					) : null}
				</div>
			) : null}

			{cardSize === 'featured' ? (
				<div className={cn('grid grid-cols-1 gap-4 @4xl:gap-8', hasSecondaryArticles && '@4xl:grid-cols-2')}>
					<JournalArticleCard
						article={featuredArticle}
						lang={lang}
						currency={currency}
						variant="featured"
						videoLabel={videoLabel}
					/>
					{/* Always two rows, so a single secondary article keeps the size it has next to another one. */}
					{hasSecondaryArticles && (
						<div className="grid h-full grid-cols-1 gap-4 @4xl:grid-rows-2 @4xl:gap-8">
							{secondaryArticles.map((article) => (
								<JournalArticleCard
									key={article.uuid}
									article={article}
									lang={lang}
									currency={currency}
									variant="secondary"
									videoLabel={videoLabel}
								/>
							))}
						</div>
					)}
				</div>
			) : (
				<div className={cn('flex flex-wrap justify-center gap-4', cardSize === 'medium' && '@4xl:gap-8')}>
					{articles.map((article) => {
						const { image } = article.content;
						const authors = getArticleAuthors(article.content);

						return (
							// A grid stretches the card to the height of its row
							<div key={article.uuid} className={cn('grid', cardWidths[cardSize])}>
								{cardSize === 'small' ? (
									<LinkCard
										size="compact"
										title={getArticleTitle(article)}
										description={formatArticleAuthorNames(authors, lang)}
										people={authors.map(toStackPerson)}
										href={
											article.slug
												? createWebsiteJournalArticleLink(article.slug, lang, currency)
												: createWebsiteJournalPath(lang, currency)
										}
										imageSrc={
											image?.filename
												? formatStoryblokUrl(image.filename, SMALL_IMAGE_SIZE, SMALL_IMAGE_SIZE, image.focus)
												: undefined
										}
									/>
								) : (
									<JournalArticleCard
										article={article}
										lang={lang}
										currency={currency}
										variant="secondary"
										videoLabel={videoLabel}
									/>
								)}
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
};
