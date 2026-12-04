import { StoryblokPreviewJournalOverviewPage } from '@/components/storyblok/storyblok-preview-journal-overview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getJournalOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';

type PreviewPageProps = {
	params: Promise<{ lang: string; currency: string }>;
	searchParams: Promise<Record<string, string | undefined>>;
};

export default async function JournalOverviewPreviewRoute({ params, searchParams }: PreviewPageProps) {
	const { lang: langSegment, currency: currencySegment } = await params;
	const lang = toWebsiteLanguage(langSegment);
	const currency = toWebsiteCurrency(currencySegment);

	return (
		<StoryblokPreviewJournalOverviewPage
			storyPath={getJournalOverviewStoryPath()}
			lang={lang}
			currency={currency}
			previewRoutePath={`${getWebsiteBasePath(lang, currency)}/journal/preview`}
			searchParams={await searchParams}
		/>
	);
}
