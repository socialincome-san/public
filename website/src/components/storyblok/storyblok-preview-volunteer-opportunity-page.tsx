import { StoryblokPreviewStory } from '@/components/storyblok/storyblok-preview-story';
import { VolunteerOpportunityDetail } from '@/components/storyblok/volunteering/volunteer-opportunity-detail';
import type { VolunteerOpportunityStory } from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getVolunteerOpportunitySlugFromStoryblokSlug } from '@/lib/storyblok/storyblok-paths';
import { getTodayMs } from '@/lib/utils/today';
import { getVolunteerOpportunityAction } from '@/modules/storyblok-content/storyblok-content.actions';

type Props = {
	storyPath: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	previewRoutePath: string;
	searchParams: Record<string, string | undefined>;
};

export const StoryblokPreviewVolunteerOpportunityPage = async ({
	storyPath,
	lang,
	currency,
	previewRoutePath,
	searchParams,
}: Props) => {
	const todayMs = await getTodayMs();

	return await StoryblokPreviewStory<VolunteerOpportunityStory>({
		storyPath,
		component: 'volunteerOpportunity',
		lang,
		previewRoutePath,
		searchParams,
		loadStory: async (path, language) => {
			const storyResult = await getVolunteerOpportunityAction({
				slug: getVolunteerOpportunitySlugFromStoryblokSlug(path),
				language,
			});

			return storyResult.success ? storyResult.data : null;
		},
		renderStory: (story) => (
			<VolunteerOpportunityDetail opportunity={story} lang={lang} currency={currency} todayMs={todayMs} />
		),
	});
};
