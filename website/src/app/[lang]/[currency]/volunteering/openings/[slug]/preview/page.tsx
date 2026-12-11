import type { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { StoryblokPreviewVolunteerOpportunityPage } from '@/components/storyblok/storyblok-preview-volunteer-opportunity-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getVolunteerOpportunityStoryPath, WEBSITE_VOLUNTEER_OPENINGS_PATH } from '@/lib/storyblok/storyblok-paths';

type PreviewPageProps = DefaultLayoutPropsWithSlug & {
	searchParams: Promise<Record<string, string | undefined>>;
};

export default async function VolunteerOpeningPreviewRoute({ params, searchParams }: PreviewPageProps) {
	const { slug, lang, currency } = await params;

	return (
		<StoryblokPreviewVolunteerOpportunityPage
			storyPath={getVolunteerOpportunityStoryPath(slug)}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/${WEBSITE_VOLUNTEER_OPENINGS_PATH}/${slug}/preview`}
			searchParams={await searchParams}
		/>
	);
}
