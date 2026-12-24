import { Community } from '@/components/community/community';
import { communityPanelFixture } from '@/components/community/community-panel-fixture';
import type { CampaignOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { CommunityPanelData } from '@/modules/community/community.types';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CampaignsOverviewPage } from './campaigns-overview-page';

jest.mock('@/components/breadcrumb/breadcrumb', () => ({
	Breadcrumb: ({ aside }: { aside?: ReactNode }) => aside,
}));

jest.mock('@/components/breadcrumb/build-breadcrumb-links', () => ({
	buildBreadcrumbLinks: jest.fn(() => Promise.resolve([])),
}));

jest.mock('@/components/community/community', () => ({ Community: jest.fn(() => null) }));

jest.mock('./campaigns-overview', () => ({ CampaignsOverview: () => null }));

jest.mock('@/modules/campaigns/campaign.actions', () => ({
	getAllCampaignsForCmsJoinWithStatsAction: jest.fn(() => Promise.resolve({ success: false, error: 'Not loaded.' })),
}));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getCampaignsAction: jest.fn(() => Promise.resolve({ success: false, error: 'Not loaded.' })),
}));

const overview = createStoryFixture<CampaignOverview>({
	name: 'Campaigns',
	full_slug: 'campaigns',
	content: { component: 'Campaign Overview', _uid: 'overview' },
});

const renderPage = async (community: Result<CommunityPanelData | null>) =>
	renderToStaticMarkup(
		await CampaignsOverviewPage({
			overview,
			lang: 'en',
			currency: 'USD',
			searchParams: Promise.resolve({}),
			community: Promise.resolve(community),
		}),
	);

beforeEach(() => {
	jest.clearAllMocks();
});

test('shows the community panel next to the breadcrumb', async () => {
	await renderPage(resultOk(communityPanelFixture));

	expect(jest.mocked(Community).mock.calls[0]?.[0]).toEqual({ data: communityPanelFixture });
});

// The panel data is null while `communityEnabled` is off
test.each([
	['is off', resultOk(null)],
	['cannot be loaded', resultFail<null>('Storyblok unavailable.')],
])('shows no community panel when it %s', async (_case, community) => {
	await renderPage(community);

	expect(Community).not.toHaveBeenCalled();
});
