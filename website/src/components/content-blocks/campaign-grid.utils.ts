import type { CampaignGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { PublicCampaignActivity, PublicCampaignCard, PublicCampaignStatsMap } from '@/modules/campaigns/campaign.types';

const DEFAULT_MAX_CAMPAIGNS = 3;

export const getGridCampaignActivity = ({
	showFilters,
	status,
}: Pick<CampaignGrid, 'showFilters' | 'status'>): PublicCampaignActivity => {
	// The filter bar filters by status itself
	if (showFilters || status === 'all') {
		return 'all';
	}

	return status === 'concluded' ? 'inactive' : 'active';
};

export const sortGridCampaigns = (
	campaigns: PublicCampaignCard[],
	sortBy: CampaignGrid['sortBy'],
	statsById: PublicCampaignStatsMap,
	lang: string,
) => {
	const getContributionsCount = (campaign: PublicCampaignCard) => statsById[campaign.id]?.contributionsCount ?? 0;

	switch (sortBy) {
		case 'endingSoon':
			// Concluded campaigns follow the active ones, the most recently ended first
			return campaigns.toSorted((a, b) =>
				a.isActive === b.isActive
					? (a.isActive ? 1 : -1) * (a.endDate.getTime() - b.endDate.getTime())
					: Number(b.isActive) - Number(a.isActive),
			);
		case 'contributions':
			return campaigns.toSorted((a, b) => getContributionsCount(b) - getContributionsCount(a));
		case 'alphabetical':
			return campaigns.toSorted((a, b) => a.title.localeCompare(b.title, lang));
		default:
			return campaigns;
	}
};

export const limitGridCampaigns = (campaigns: PublicCampaignCard[], maxCampaigns: CampaignGrid['maxCampaigns']) =>
	maxCampaigns === 'all' ? campaigns : campaigns.slice(0, Number(maxCampaigns) || DEFAULT_MAX_CAMPAIGNS);
