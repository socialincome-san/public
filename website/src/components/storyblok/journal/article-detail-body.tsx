import { AfricaMapBlock } from '@/components/content-blocks/africa-map';
import { ArticleCollectionBlock, type ArticleCollectionBlok } from '@/components/content-blocks/article-collection';
import { CountryReadinessBlock, type CountryReadinessBlok } from '@/components/content-blocks/country-readiness';
import { GalleryBlock } from '@/components/content-blocks/gallery';
import { JournalTeasersBlock } from '@/components/content-blocks/journal-teasers';
import { PeoplePillBlock } from '@/components/content-blocks/people-pill';
import { SelectionFunnelBlock } from '@/components/content-blocks/selection-funnel';
import { DonationForm } from '@/components/donation-wizard/donation-form';
import { ArticleRichText } from '@/components/storyblok/journal/article-rich-text';
import { OriginalLanguageLink } from '@/components/storyblok/journal/original-language-link';
import { TagBadge } from '@/components/storyblok/journal/tag-badge';
import type {
	AfricaMap,
	GalleryBlock as GalleryBlok,
	JournalTeasers,
	PeoplePill,
	SelectionFunnel,
} from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getRichTextBloks } from '@/lib/storyblok/storyblok-richtext';
import type { JournalArticle } from '@/modules/journal/journal.types';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';

type Props = {
	story: ISbStoryData<JournalArticle>;
	slug: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

type ServerBlok =
	AfricaMap | ArticleCollectionBlok | CountryReadinessBlok | GalleryBlok | JournalTeasers | PeoplePill | SelectionFunnel;

const isServerBlok = (blok: unknown): blok is ServerBlok =>
	typeof blok === 'object' &&
	blok !== null &&
	'component' in blok &&
	(blok.component === 'africaMap' ||
		blok.component === 'articleCollection' ||
		blok.component === 'countryReadiness' ||
		blok.component === 'galleryBlock' ||
		blok.component === 'journalTeasers' ||
		blok.component === 'peoplePill' ||
		blok.component === 'selectionFunnel') &&
	'_uid' in blok &&
	typeof blok._uid === 'string';

export const ArticleDetailBody = async ({ story, slug, lang, currency }: Props) => {
	const [t, tCommon] = await Promise.all([getTranslations('website-journal'), getTranslations('common')]);
	const article = story.content;
	// The rich text renders on the client, but these blocks load their data on the server
	const renderServerBlok = (blok: ServerBlok) => {
		switch (blok.component) {
			case 'africaMap':
				return <AfricaMapBlock blok={blok} lang={lang} currency={currency} placement="article" />;
			case 'articleCollection':
				return (
					<ArticleCollectionBlock
						blok={blok}
						lang={lang}
						currency={currency}
						placement="article"
						currentArticleUuid={story.uuid}
					/>
				);
			case 'countryReadiness':
				return <CountryReadinessBlock blok={blok} lang={lang} currency={currency} placement="article" />;
			case 'galleryBlock':
				return <GalleryBlock blok={blok} lang={lang} placement="article" />;
			case 'journalTeasers':
				return (
					<JournalTeasersBlock
						blok={blok}
						lang={lang}
						currency={currency}
						placement="article"
						currentArticleUuid={story.uuid}
					/>
				);
			case 'peoplePill':
				return <PeoplePillBlock blok={blok} lang={lang} currency={currency} placement="article" />;
			case 'selectionFunnel':
				return <SelectionFunnelBlock blok={blok} lang={lang} currency={currency} placement="article" />;
		}
	};
	const serverBloks = Object.fromEntries(
		getRichTextBloks(article.content)
			.filter(isServerBlok)
			.map((blok) => [blok._uid, renderServerBlok(blok)]),
	);

	return (
		<>
			<OriginalLanguageLink
				originalLanguage={article.originalLanguage}
				slug={slug}
				lang={lang}
				currency={currency}
				text={t('article.from-original-language')}
				languageName={article.originalLanguage ? tCommon(`language-name.${article.originalLanguage}`) : ''}
			/>

			<div className="prose text-foreground prose-a:text-primary max-w-none [&_a]:[font-size:inherit]! [&_a]:[font-weight:inherit]! [&_a]:[color:inherit]!">
				<ArticleRichText document={article.content} lang={lang} donationForm={<DonationForm />} serverBloks={serverBloks} />
			</div>

			{article.footnotes && (
				<div className="text-muted-foreground">
					<ArticleRichText document={article.footnotes} lang={lang} donationForm={<DonationForm />} variant="footnotes" />
				</div>
			)}

			{article.tags && article.tags.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{article.tags.map((tag) => (
						<TagBadge key={tag.slug} tag={tag} lang={lang} currency={currency} />
					))}
				</div>
			)}
		</>
	);
};
