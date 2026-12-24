import { Community } from '@/components/community/community';
import { communityPanelFixture } from '@/components/community/community-panel-fixture';
import type { LocalPartnersOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { CommunityPanelData } from '@/modules/community/community.types';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LocalPartnersOverviewPage } from './local-partners-overview-page';

jest.mock('@/components/breadcrumb/breadcrumb', () => ({
	Breadcrumb: ({ aside }: { aside?: ReactNode }) => aside,
}));

jest.mock('@/components/breadcrumb/build-breadcrumb-links', () => ({
	buildBreadcrumbLinks: jest.fn(() => Promise.resolve([])),
}));

jest.mock('@/components/community/community', () => ({ Community: jest.fn(() => null) }));

jest.mock('./local-partners-overview', () => ({ LocalPartnersOverview: () => null }));

jest.mock('./local-partners-teaser-intro', () => ({ LocalPartnersTeaserIntro: () => null }));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getLocalPartnersAction: jest.fn(() => Promise.resolve({ success: false, error: 'Not loaded.' })),
}));

const overview = createStoryFixture<LocalPartnersOverview>({
	name: 'Local partners',
	full_slug: 'local-partners',
	content: { component: 'local partners overview', _uid: 'overview' },
});

const renderPage = async (community: Result<CommunityPanelData | null>) =>
	renderToStaticMarkup(
		await LocalPartnersOverviewPage({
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
