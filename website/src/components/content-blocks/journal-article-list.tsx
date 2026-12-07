import type { AnySearchParams } from '@/app/page-props';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { JournalArticleList } from '@/components/storyblok/journal/journal-article-list';
import { getJournalSearchQuery, loadJournalOverview } from '@/components/storyblok/journal/load-journal-overview';
import { MoreArticlesButton } from '@/components/storyblok/journal/more-articles-button';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

// Mirrors the `journalArticleList` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type JournalArticleListBlok = {
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'journalArticleList';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: JournalArticleListBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams?: Promise<AnySearchParams>;
};

const ListForSearchParams = async ({ lang, currency, searchParams }: Omit<Props, 'blok'>) => {
	const resolvedSearchParams = (await searchParams) ?? {};
	const [t, result] = await Promise.all([
		getTranslations('website-journal'),
		loadJournalOverview(lang, currency, resolvedSearchParams),
	]);
	if (!result.success) {
		return null;
	}
	const { articles, showMoreArticlesLink, pathname } = result.data;

	return (
		<div className="space-y-10">
			<JournalArticleList
				articles={articles}
				initialQuery={getJournalSearchQuery(resolvedSearchParams)}
				lang={lang}
				currency={currency}
				videoLabel={t('badge.video')}
			/>
			{showMoreArticlesLink && <MoreArticlesButton label={t('overview.more-articles')} pathname={pathname} />}
		</div>
	);
};

export const JournalArticleListBlock = async ({ blok, lang, currency, searchParams }: Props) => {
	const t = await getTranslations('website-journal');

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<Suspense fallback={<AppLoadingSkeleton message={t('overview.loading')} />}>
				<ListForSearchParams lang={lang} currency={currency} searchParams={searchParams} />
			</Suspense>
		</BlockWrapper>
	);
};
