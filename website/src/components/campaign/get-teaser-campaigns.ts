import { resolveCampaignsWithCmsEntries } from '@/components/campaign/campaigns-overview.server';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { getAllCampaignsForCmsJoinWithStatsAction } from '@/modules/campaigns/campaign.actions';
import type { PublicCampaignActivity, PublicCampaignsWithStats } from '@/modules/campaigns/campaign.types';
import { getCampaignsAction } from '@/modules/storyblok-content/storyblok-content.actions';

const TEASER_LIMIT = 3;

export const getCampaignCards = async (
	lang: WebsiteLanguage,
	activity: PublicCampaignActivity,
): Promise<PublicCampaignsWithStats> => {
	const [campaignStoriesResult, campaignsResult] = await Promise.all([
		getCampaignsAction(lang),
		getAllCampaignsForCmsJoinWithStatsAction(activity),
	]);

	const campaignStories = campaignStoriesResult.success ? campaignStoriesResult.data : [];
	const campaignsData = campaignsResult.success ? campaignsResult.data : { campaigns: [], statsById: {} };

	return resolveCampaignsWithCmsEntries(campaignStories, campaignsData.campaigns, campaignsData.statsById);
};

export const getTeaserCampaigns = async (lang: WebsiteLanguage, excludeSlug?: string): Promise<PublicCampaignsWithStats> => {
	const resolved = await getCampaignCards(lang, 'active');
	const campaigns = resolved.campaigns.filter((campaign) => campaign.slug !== excludeSlug).slice(0, TEASER_LIMIT);

	const campaignIds = new Set(campaigns.map((campaign) => campaign.id));
	const statsById = Object.fromEntries(
		Object.entries(resolved.statsById).filter(([campaignId]) => campaignIds.has(campaignId)),
	);

	return { campaigns, statsById };
};
