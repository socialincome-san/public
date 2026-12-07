import { CampaignDetail } from '@/components/campaign/campaign-detail';
import type { CampaignStory } from '@/components/storyblok/campaign/campaign.types';
import { getCampaignPortalSlug, getCampaignTitle } from '@/components/storyblok/campaign/campaign.utils';
import { StoryblokPreviewStory } from '@/components/storyblok/storyblok-preview-story';
import { type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { getCampaignByPortalSlugAction } from '@/modules/campaigns/campaign.actions';
import { getCommunityPanelDataAction } from '@/modules/community/community.actions';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { notFound } from 'next/navigation';

type Props = {
	storyPath: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	previewRoutePath: string;
	searchParams: Record<string, string | undefined>;
};

export const StoryblokPreviewCampaignPage = async ({ storyPath, lang, currency, previewRoutePath, searchParams }: Props) => {
	return await StoryblokPreviewStory<CampaignStory>({
		storyPath,
		component: 'Campaign',
		lang,
		previewRoutePath,
		searchParams,
		loadStory: async (path, language) => {
			const storyResult = await getStoryWithFallbackAction<CampaignStory>({ storyPath: path, language });

			return storyResult.success ? storyResult.data : null;
		},
		renderStory: async (story) => {
			const portalSlug = getCampaignPortalSlug(story.content);
			if (!portalSlug) {
				return notFound();
			}

			const [campaignResult, communityResult] = await Promise.all([
				getCampaignByPortalSlugAction(portalSlug),
				getCommunityPanelDataAction({ page: story.content, language: lang, currency }),
			]);
			if (!campaignResult.success || !campaignResult.data) {
				return notFound();
			}

			return (
				<CampaignDetail
					campaign={campaignResult.data}
					title={getCampaignTitle(story.content)}
					description={story.content.description}
					creatorName={story.content.creatorName}
					quote={story.content.quote ?? ''}
					primaryImage={story.content.primaryImage}
					profilePicture={story.content.profilePicture}
					sectionDescription={story.content.sectionDescription}
					sectionImage={story.content.sectionImage}
					instagramHandle={story.content.instagramHandle}
					xHandle={story.content.xHandle}
					tiktokHandle={story.content.tiktokHandle}
					linkWebsite={story.content.linkWebsite}
					faq={story.content.faq}
					campaignSlug={story.slug}
					lang={lang}
					currency={currency}
					community={communityResult.success ? communityResult.data : null}
				/>
			);
		},
	});
};
