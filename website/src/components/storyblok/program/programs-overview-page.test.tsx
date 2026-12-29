import { Community } from '@/components/community/community';
import { communityPanelFixture } from '@/components/community/community-panel-fixture';
import { PageBlocks } from '@/components/content-types/page';
import type { ProgramOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { CommunityPanelData } from '@/modules/community/community.types';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProgramsOverviewPage } from './programs-overview-page';
import { ProgramsOverviewSection } from './programs-overview-section';

jest.mock('@/components/content-types/page', () => ({ PageBlocks: jest.fn(() => null) }));

jest.mock('./programs-overview-section', () => ({ ProgramsOverviewSection: jest.fn(() => null) }));

jest.mock('@/components/breadcrumb/breadcrumb', () => ({
	Breadcrumb: ({ aside }: { aside?: ReactNode }) => aside,
}));

jest.mock('@/components/community/community', () => ({ Community: jest.fn(() => null) }));

jest.mock('@/components/breadcrumb/build-breadcrumb-links', () => ({
	buildBreadcrumbLinks: jest.fn(() => Promise.resolve([])),
}));

const renderPage = async (
	content: Partial<ProgramOverview>,
	community: Result<CommunityPanelData | null> = resultOk(null),
) => {
	const overview = createStoryFixture<ProgramOverview>({
		name: 'Programs',
		uuid: 'overview-uuid',
		full_slug: 'programs',
		content: {
			component: 'programOverview',
			_uid: 'overview',
			content: [],
			programDefaultImage: assetFixture,
			...content,
		},
	});
	const searchParams = Promise.resolve({});

	return renderToStaticMarkup(
		await ProgramsOverviewPage({
			overview,
			lang: 'en',
			currency: 'USD',
			searchParams,
			community: Promise.resolve(community),
		}),
	);
};

beforeEach(() => {
	jest.clearAllMocks();
});

test('renders the blocks of the story when it has some', async () => {
	await renderPage({ content: [{ component: 'programGrid', _uid: 'grid' }] });

	expect(PageBlocks).toHaveBeenCalled();
	expect(ProgramsOverviewSection).not.toHaveBeenCalled();
});

test.each([[undefined], [[]]])('falls back to the legacy fields when the blocks are %j', async (blocks) => {
	const markup = await renderPage({ content: blocks, title: 'Legacy title', showFilters: false });

	expect(PageBlocks).not.toHaveBeenCalled();
	expect(markup).toContain('Legacy title');
	expect(jest.mocked(ProgramsOverviewSection).mock.calls[0]?.[0].showFilters).toBe(false);
});

test('shows the community panel next to the breadcrumb', async () => {
	await renderPage({ content: [{ component: 'programGrid', _uid: 'grid' }] }, resultOk(communityPanelFixture));

	expect(jest.mocked(Community).mock.calls[0]?.[0]).toEqual({ data: communityPanelFixture });
});

// The panel data is null while `communityEnabled` is off
test.each([
	['is off', resultOk(null)],
	['cannot be loaded', resultFail<null>('Storyblok unavailable.')],
])('shows no community panel when it %s', async (_case, community) => {
	await renderPage({ content: [{ component: 'programGrid', _uid: 'grid' }] }, community);

	expect(Community).not.toHaveBeenCalled();
});
