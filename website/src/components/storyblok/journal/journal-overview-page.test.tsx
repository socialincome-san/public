import { Community } from '@/components/community/community';
import { communityPanelFixture } from '@/components/community/community-panel-fixture';
import { PageBlocks } from '@/components/content-types/page';
import type { JournalOverview as JournalOverviewContent } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { CommunityPanelData } from '@/modules/community/community.types';
import type { JournalOverviewPageData } from '@/modules/journal/journal.types';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JournalOverview } from './journal-overview';
import { JournalOverviewPage } from './journal-overview-page';
import { loadJournalOverview } from './load-journal-overview';

jest.mock('@/components/content-types/page', () => ({ PageBlocks: jest.fn(() => null) }));

jest.mock('./journal-overview', () => ({ JournalOverview: jest.fn(() => null) }));

jest.mock('./load-journal-overview', () => ({
	...jest.requireActual<typeof import('./load-journal-overview')>('./load-journal-overview'),
	loadJournalOverview: jest.fn(),
}));

jest.mock('@/components/breadcrumb/breadcrumb', () => ({
	Breadcrumb: ({ aside }: { aside?: ReactNode }) => aside,
}));

jest.mock('@/components/community/community', () => ({ Community: jest.fn(() => null) }));

jest.mock('next-intl/server', () => ({ getTranslations: jest.fn().mockResolvedValue((key: string) => key) }));

jest.mock('next/navigation', () => ({
	notFound: () => {
		throw new Error('NOT_FOUND');
	},
}));

const pageData: JournalOverviewPageData = {
	articles: [],
	authors: [],
	articleTypes: [],
	allArticlesSummary: { count: 0, latestAuthors: [] },
	articleTypeSummaries: {},
	showMoreArticlesLink: false,
	pageTitle: 'Journal',
	pageDescription: 'Stories',
	journalPath: '/en/usd/journal',
	pathname: '/en/usd/journal',
	breadcrumbs: [],
	roleLabels: {},
};

const blocks: JournalOverviewContent['content'] = [
	{ component: 'text', _uid: 'text' },
	{ component: 'pageIntro', _uid: 'intro', title: 'Our **journal**', description: 'From the story' },
	{ component: 'journalArticleTypeFilter', _uid: 'filter' },
	{ component: 'journalArticleList', _uid: 'list' },
	{ component: 'pageIntro', _uid: 'second-intro', title: 'Editors' },
];

const story = (content: JournalOverviewContent['content'] | undefined) => {
	// A story saved before the field existed comes without it
	const fields: Partial<JournalOverviewContent> = { content };

	return createStoryFixture<JournalOverviewContent>({
		uuid: 'overview-uuid',
		content: { component: 'journalOverview', _uid: 'overview', content: [], ...fields },
	});
};

// Runs the server component, whose elements are checked through the mocked children
const renderPage = async (
	overview: ReturnType<typeof story> | undefined,
	searchParams: Record<string, string> = {},
	data = pageData,
	community?: Result<CommunityPanelData | null>,
) => {
	jest.mocked(loadJournalOverview).mockResolvedValue(resultOk(data));
	const element = await JournalOverviewPage({
		overview,
		lang: 'en',
		currency: 'USD',
		searchParams: Promise.resolve(searchParams),
		community: community && Promise.resolve(community),
	});
	renderToStaticMarkup(element);
};

const renderedBlocks = () => jest.mocked(PageBlocks).mock.calls[0]?.[0].blocks;

beforeEach(() => {
	jest.clearAllMocks();
});

test.each([
	['is missing', undefined],
	['has no blocks field', story(undefined)],
	['has no blocks', story([])],
])('renders the journal without a story when the story %s', async (_case, overview) => {
	await renderPage(overview, { q: 'cash' });

	expect(PageBlocks).not.toHaveBeenCalled();
	expect(jest.mocked(JournalOverview).mock.calls[0]?.[0]).toMatchObject({ pageTitle: 'Journal', initialQuery: 'cash' });
});

test('renders the blocks of the story as they are without a filter', async () => {
	await renderPage(story(blocks));

	expect(JournalOverview).not.toHaveBeenCalled();
	expect(renderedBlocks()).toEqual(blocks);
});

test.each([
	['type', { type: 'interview' }],
	['tag', { tag: 'interview' }],
	['type next to an empty tag', { tag: '', type: 'interview' }],
])('introduces a view filtered by %s with its name and description', async (_case, searchParams) => {
	await renderPage(story(blocks), searchParams, { ...pageData, pageTitle: 'Interviews', pageDescription: 'Talks' });

	expect(renderedBlocks()).toEqual([
		blocks[0],
		{ ...blocks[1], title: 'Interviews', description: 'Talks' },
		...blocks.slice(2),
	]);
});

test('adds an intro to a filtered view when the story has none', async () => {
	const withoutIntro = blocks.filter((block) => block.component !== 'pageIntro');
	await renderPage(story(withoutIntro), { tag: 'impact' }, { ...pageData, pageTitle: 'Impact', pageDescription: undefined });

	expect(renderedBlocks()).toEqual([
		expect.objectContaining({ component: 'pageIntro', title: 'Impact', description: undefined }),
		...withoutIntro,
	]);
});

test('answers 404 for an unknown tag or article type', async () => {
	jest.mocked(loadJournalOverview).mockResolvedValue(resultFail('Journal tag not found', 404));

	await expect(
		JournalOverviewPage({
			overview: story(blocks),
			lang: 'en',
			currency: 'USD',
			searchParams: Promise.resolve({ tag: 'unknown' }),
		}),
	).rejects.toThrow('NOT_FOUND');
});

test('shows the community panel next to the breadcrumb', async () => {
	await renderPage(story(blocks), {}, pageData, resultOk(communityPanelFixture));

	expect(jest.mocked(Community).mock.calls[0]?.[0]).toEqual({ data: communityPanelFixture });
});

// The panel data is null while `communityEnabled` is off
test.each([
	['is off', resultOk(null)],
	['cannot be loaded', resultFail<null>('Storyblok unavailable.')],
])('shows no community panel when it %s', async (_case, community) => {
	await renderPage(story(blocks), {}, pageData, community);

	expect(Community).not.toHaveBeenCalled();
});
