import { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import { StoryblokPreviewCampaignsOverviewPage } from '@/components/storyblok/storyblok-preview-campaigns-overview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getCampaignsOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';

type PreviewPageProps = DefaultLayoutProps & {
	searchParams: Promise<Record<string, string | undefined>>;
};

export default async function CampaignsOverviewPreviewRoute({ params, searchParams }: PreviewPageProps) {
	const { lang, currency } = await params;
	const resolvedSearchParams = await searchParams;

	return (
		<StoryblokPreviewCampaignsOverviewPage
			storyPath={getCampaignsOverviewStoryPath()}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/campaigns/preview`}
			searchParams={resolvedSearchParams}
		/>
	);
}
