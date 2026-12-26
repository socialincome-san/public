import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import type { AnySearchParams } from '@/app/page-props';
import {
	hasJournalOverviewBlocks,
	JournalOverviewPage,
	type JournalOverviewContent,
} from '@/components/storyblok/journal/journal-overview-page';
import { hasJournalFilter, loadJournalOverview } from '@/components/storyblok/journal/load-journal-overview';
import { toWebsiteCurrency, toWebsiteLanguage, type WebsiteLanguage } from '@/lib/i18n/utils';
import { getJournalOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getPageStoryMetadata } from '@/lib/storyblok/storyblok-richtext';
import { getStoryblokMetadataImage } from '@/lib/storyblok/storyblok-utils';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';

type JournalOverviewPageProps = {
	params: Promise<{ lang: string; currency: string }>;
	searchParams: Promise<AnySearchParams>;
};

const getOverviewStory = (lang: WebsiteLanguage) =>
	getStoryWithFallback<ISbStoryData<JournalOverviewContent>>(getJournalOverviewStoryPath(), lang);

export const generateMetadata = async ({ params, searchParams }: JournalOverviewPageProps) => {
	const { lang: langSegment, currency } = await params;
	const lang = toWebsiteLanguage(langSegment);
	const resolvedSearchParams = await searchParams;

	if (hasJournalFilter(resolvedSearchParams)) {
		const pageResult = await loadJournalOverview(lang, toWebsiteCurrency(currency), resolvedSearchParams);
		if (pageResult.success) {
			return getPageMetadata(lang, 'journal', {
				title: pageResult.data.pageTitle,
				description: pageResult.data.pageDescription,
			});
		}
	}

	const [t, overviewResult] = await Promise.all([
		getTranslations({ locale: lang, namespace: 'website-journal' }),
		getOverviewStory(lang),
	]);
	const story =
		overviewResult.success && hasJournalOverviewBlocks(overviewResult.data)
			? getPageStoryMetadata(overviewResult.data.content)
			: undefined;
	const title = story?.title ?? t('overview.title');

	return getPageMetadata(lang, 'journal', {
		title,
		description: story?.description ?? t('overview.description'),
		...(story?.image ? { image: getStoryblokMetadataImage(story.image, title) } : {}),
	});
};

export default async function Page({ params, searchParams }: JournalOverviewPageProps) {
	const { lang: langSegment, currency } = await params;
	const lang = toWebsiteLanguage(langSegment);
	const overviewResult = await getOverviewStory(lang);

	return (
		<JournalOverviewPage
			overview={overviewResult.success ? overviewResult.data : undefined}
			lang={lang}
			currency={toWebsiteCurrency(currency)}
			searchParams={searchParams}
		/>
	);
}
