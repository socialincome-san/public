import type { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import type { AnySearchParams } from '@/app/page-props';
import { JournalOverview } from '@/components/storyblok/journal/journal-overview';
import { toWebsiteCurrency, toWebsiteLanguage, type WebsiteLanguage } from '@/lib/i18n/utils';
import { getJournalOverviewPageData } from '@/modules/journal/journal.cache';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

type JournalOverviewPageProps = {
	params: Promise<{ lang: WebsiteLanguage; currency: string }>;
	searchParams: Promise<AnySearchParams>;
};

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const t = await getTranslations({ locale: lang, namespace: 'website-journal' });

	return getPageMetadata(lang, 'journal', {
		title: t('overview.title'),
		description: t('overview.description'),
	});
};

export default async function Page({ params, searchParams }: JournalOverviewPageProps) {
	const { lang, currency: currencySegment } = await params;
	const currency = toWebsiteCurrency(currencySegment);
	const resolvedSearchParams = await searchParams;
	const tagSlug = typeof resolvedSearchParams.tag === 'string' ? resolvedSearchParams.tag : undefined;
	const articleTypeSlug = typeof resolvedSearchParams.type === 'string' ? resolvedSearchParams.type : undefined;

	const [t, tCommon] = await Promise.all([getTranslations('website-journal'), getTranslations('website-common')]);

	const pageResult = await getJournalOverviewPageData({
		lang,
		currency,
		labels: {
			homeLabel: tCommon('breadcrumb.home'),
			journalLabel: t('overview.title'),
			overviewTitle: t('overview.title'),
			overviewDescription: t('overview.description'),
		},
		filter: { tagSlug, articleTypeSlug },
	});

	if (!pageResult.success) {
		notFound();
	}

	return (
		<JournalOverview
			{...pageResult.data}
			editorsHeading={t('overview.editors')}
			allArticleTypesLabel={t('overview.all')}
			initialQuery={typeof resolvedSearchParams.q === 'string' ? resolvedSearchParams.q : ''}
			moreArticlesLabel={t('overview.more-articles')}
			videoLabel={t('badge.video')}
			lang={lang}
			currency={currency}
		/>
	);
}
