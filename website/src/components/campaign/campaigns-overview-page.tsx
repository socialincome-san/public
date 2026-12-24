import type { AnySearchParams } from '@/app/page-props';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { CampaignsOverview } from '@/components/campaign/campaigns-overview';
import { resolveCampaignsWithCmsEntries } from '@/components/campaign/campaigns-overview.server';
import { Community } from '@/components/community/community';
import type { CampaignStory } from '@/components/storyblok/campaign/campaign.types';
import type { CampaignOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import { getAllCampaignsForCmsJoinWithStatsAction } from '@/modules/campaigns/campaign.actions';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { getCampaignsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import type { ISbStoryData } from '@storyblok/js';
import { Suspense } from 'react';

type Props = {
	overview: ISbStoryData<CampaignOverview>;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
	community: Promise<Result<CommunityPanelData | null>>;
};

const FilteredCampaigns = async ({
	lang,
	currency,
	searchParams,
	showFilters,
}: Omit<Props, 'overview' | 'community'> & { showFilters: boolean }) => {
	const [campaignStoriesResult, campaignsResult, resolvedSearchParams] = await Promise.all([
		getCampaignsAction(lang),
		// Activity filter is applied in CampaignsOverview via campaign.isActive.
		getAllCampaignsForCmsJoinWithStatsAction('all'),
		searchParams,
	]);
	const campaignStories = (campaignStoriesResult.success ? campaignStoriesResult.data : []) as CampaignStory[];
	const campaignsData = campaignsResult.success ? campaignsResult.data : { campaigns: [], statsById: {} };
	const { campaigns, statsById } = resolveCampaignsWithCmsEntries(
		campaignStories,
		campaignsData.campaigns,
		campaignsData.statsById,
	);

	return (
		<CampaignsOverview
			campaigns={campaigns}
			statsById={statsById}
			lang={lang}
			currency={currency}
			searchParams={showFilters ? resolvedSearchParams : {}}
			showFilters={showFilters}
		/>
	);
};

export const CampaignsOverviewPage = async ({ overview, lang, currency, searchParams, community }: Props) => {
	const title = overview.content.title?.trim() ?? overview.name;
	const text = overview.content.text?.trim();
	const [breadcrumbLinks, communityResult] = await Promise.all([
		buildBreadcrumbLinks({
			fullSlug: overview.full_slug,
			currentLabel: title,
			lang,
			currency,
			includeCurrentLabel: false,
		}),
		community,
	]);

	return (
		<div className="flex flex-col gap-8 py-8">
			<Breadcrumb
				links={breadcrumbLinks}
				layout="section"
				aside={communityResult.success && communityResult.data ? <Community data={communityResult.data} /> : null}
			/>
			<BlockWrapper marginTop="none" marginBottom="none">
				<div className="flex w-full flex-col gap-8">
					<PageIntro title={title} description={text} />
					<Suspense fallback={<AppLoadingSkeleton />}>
						<FilteredCampaigns
							lang={lang}
							currency={currency}
							searchParams={searchParams}
							showFilters={overview.content.showFilters !== false}
						/>
					</Suspense>
				</div>
			</BlockWrapper>
		</div>
	);
};
