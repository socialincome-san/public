import { blockMargins } from '@/components/content-blocks/block-margins';
import { getSelectedArticles } from '@/components/journal/get-selected-articles';
import { JournalTeasersSection, type JournalTeasersCardSize } from '@/components/journal/journal-teasers-section';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import { JournalTeasers } from '@/generated/storyblok/types/109655/storyblok-components';
import { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

// The featured layout has three places. Small and medium cards wrap, so editors may select more
const SELECTED_LIMIT: Record<JournalTeasersCardSize, number> = { featured: 3, small: 6, medium: 6 };
// The newest articles fill one row
const LATEST_LIMIT: Record<JournalTeasersCardSize, number> = { featured: 3, small: 3, medium: 2 };

type Props = {
	blok: JournalTeasers;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
	// The article the block sits in, which it does not tease
	currentArticleUuid?: string;
};

export const JournalTeasersBlock = async ({ blok, lang, currency, placement = 'page', currentArticleUuid }: Props) => {
	const { heading } = blok;
	// Storyblok stores an unselected option as ''
	const cardSize = blok.cardSize === undefined || blok.cardSize === '' ? 'featured' : blok.cardSize;
	const limit = (blok.articlesDisplayMode === 'selected' ? SELECTED_LIMIT : LATEST_LIMIT)[cardSize];
	const [t, allArticles] = await Promise.all([getTranslations('website-journal'), getSelectedArticles(blok, lang)]);
	const articles = allArticles.filter((article) => article.uuid !== currentArticleUuid).slice(0, limit);

	if (!articles.length) {
		return null;
	}

	const section = (
		<JournalTeasersSection
			heading={heading ? <StoryblokMarkdown>{heading}</StoryblokMarkdown> : undefined}
			articles={articles}
			lang={lang}
			currency={currency}
			cardSize={cardSize}
			journalCtaLabel={blok.hideJournalButton ? undefined : t('teasers.goToJournal')}
			videoLabel={t('badge.video')}
		/>
	);

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the headings, links and images of the cards
		return (
			<div className="not-prose my-8" {...storyblokEditable(blok)}>
				{section}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{section}
		</BlockWrapper>
	);
};
