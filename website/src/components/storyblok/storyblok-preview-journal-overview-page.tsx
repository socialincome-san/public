import { JournalOverviewPage } from '@/components/storyblok/journal/journal-overview-page';
import { StoryblokPreviewStory } from '@/components/storyblok/storyblok-preview-story';
import type { JournalOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getCommunityPanelDataAction } from '@/modules/community/community.actions';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { ISbStoryData } from '@storyblok/js';

type Props = {
	storyPath: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	previewRoutePath: string;
	searchParams: Record<string, string | undefined>;
};

export const StoryblokPreviewJournalOverviewPage = async ({
	storyPath,
	lang,
	currency,
	previewRoutePath,
	searchParams,
}: Props) => {
	return await StoryblokPreviewStory<ISbStoryData<JournalOverview>>({
		storyPath,
		component: 'journalOverview',
		lang,
		previewRoutePath,
		searchParams,
		loadStory: async (path, language) => {
			const storyResult = await getStoryWithFallbackAction<ISbStoryData<JournalOverview>>({
				storyPath: path,
				language,
			});

			return storyResult.success ? storyResult.data : null;
		},
		renderStory: (overview) => (
			<JournalOverviewPage
				overview={overview}
				lang={lang}
				currency={currency}
				searchParams={Promise.resolve(searchParams)}
				community={getCommunityPanelDataAction({ page: overview.content, language: lang, currency })}
			/>
		),
	});
};
