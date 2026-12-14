import type { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import { StoryblokPreviewPage } from '@/components/storyblok/storyblok-preview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath, WEBSITE_VOLUNTEER_OPENINGS_PATH } from '@/lib/storyblok/storyblok-paths';

type PreviewPageProps = DefaultLayoutProps & {
	searchParams: Promise<Record<string, string | undefined>>;
};

// Without this route the preview of the openings overview would be read as an opening called "preview"
export default async function VolunteerOpeningsPreviewRoute({ params, searchParams }: PreviewPageProps) {
	const { lang, currency } = await params;

	return (
		<StoryblokPreviewPage
			storyPath={getPageStoryPath(WEBSITE_VOLUNTEER_OPENINGS_PATH)}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/${WEBSITE_VOLUNTEER_OPENINGS_PATH}/preview`}
			searchParams={await searchParams}
		/>
	);
}
