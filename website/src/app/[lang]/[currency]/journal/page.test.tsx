import { communityPanelFixture } from '@/components/community/community-panel-fixture';
import { JournalOverviewPage } from '@/components/storyblok/journal/journal-overview-page';
import { loadJournalOverview } from '@/components/storyblok/journal/load-journal-overview';
import type { JournalOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import { getPageMetadata } from '../page-metadata';
import Page, { generateMetadata } from './page';

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({ getStoryWithFallback: jest.fn() }));

jest.mock('@/modules/community/community.cache', () => ({ getCommunityPanelData: jest.fn() }));

jest.mock('@/components/content-types/page', () => ({ PageBlocks: () => null }));

jest.mock('@/components/storyblok/journal/journal-overview', () => ({ JournalOverview: () => null }));

jest.mock('../page-metadata', () => ({ getPageMetadata: jest.fn() }));

jest.mock('@/components/storyblok/journal/journal-overview-page', () => ({
	...jest.requireActual<object>('@/components/storyblok/journal/journal-overview-page'),
	JournalOverviewPage: jest.fn(() => null),
}));

jest.mock('@/components/storyblok/journal/load-journal-overview', () => ({
	...jest.requireActual<object>('@/components/storyblok/journal/load-journal-overview'),
	loadJournalOverview: jest.fn(),
}));

jest.mock('next-intl/server', () => ({ getTranslations: jest.fn().mockResolvedValue((key: string) => key) }));

const overview = createStoryFixture<JournalOverview>({
	name: 'Journal story',
	content: {
		component: 'journalOverview',
		_uid: 'overview',
		content: [{ component: 'pageIntro', _uid: 'intro', title: 'Our **journal**', description: 'From the story' }],
	},
});

const props = (searchParams: Record<string, string> = {}) => ({
	params: Promise.resolve({ lang: 'en', currency: 'usd' }),
	searchParams: Promise.resolve(searchParams),
});

beforeEach(() => {
	jest.clearAllMocks();
});

describe('page', () => {
	test('passes the story on', async () => {
		jest.mocked(getStoryWithFallback).mockResolvedValue(resultOk(overview));
		const element = await Page(props());

		expect(getStoryWithFallback).toHaveBeenCalledWith('pages/journal/journal', 'en');
		expect(element.type).toBe(JournalOverviewPage);
		expect(element.props).toMatchObject({ overview, lang: 'en', currency: 'USD' });
	});

	test('loads the community panel the story has enabled', async () => {
		jest
			.mocked(getStoryWithFallback)
			.mockResolvedValue(resultOk({ ...overview, content: { ...overview.content, communityEnabled: true } }));
		jest.mocked(getCommunityPanelData).mockResolvedValue(resultOk(communityPanelFixture));
		const element = await Page(props());

		expect(getCommunityPanelData).toHaveBeenCalledWith(expect.objectContaining({ communityEnabled: true }), 'en', 'USD');
		expect(element.props).toHaveProperty('community', expect.any(Promise));
	});

	test('renders without a story when it cannot be loaded, instead of a 404', async () => {
		jest.mocked(getStoryWithFallback).mockResolvedValue(resultFail('Not found.', 404));
		const element = await Page(props());

		expect(element.props).toMatchObject({ overview: undefined });
		expect(getCommunityPanelData).not.toHaveBeenCalled();
	});
});

describe('metadata', () => {
	test('comes from the story', async () => {
		jest.mocked(getStoryWithFallback).mockResolvedValue(resultOk(overview));
		await generateMetadata(props());

		expect(getPageMetadata).toHaveBeenCalledWith('en', 'journal', {
			title: 'Our journal',
			description: 'From the story',
		});
	});

	test.each([
		['cannot be loaded', resultFail<typeof overview>('Not found.', 404)],
		['has no blocks', resultOk({ ...overview, content: { ...overview.content, content: [] } })],
	])('falls back to the translations when the story %s', async (_case, storyResult) => {
		jest.mocked(getStoryWithFallback).mockResolvedValue(storyResult);
		await generateMetadata(props());

		expect(getPageMetadata).toHaveBeenCalledWith('en', 'journal', {
			title: 'overview.title',
			description: 'overview.description',
		});
	});

	test('names the article type or tag of a filtered view', async () => {
		jest.mocked(getStoryWithFallback).mockResolvedValue(resultOk(overview));
		jest.mocked(loadJournalOverview).mockResolvedValue(
			resultOk({
				articles: [],
				authors: [],
				articleTypes: [],
				allArticlesSummary: { count: 0, latestAuthors: [] },
				articleTypeSummaries: {},
				showMoreArticlesLink: false,
				pageTitle: 'Interviews',
				pageDescription: 'Talks',
				journalPath: '/en/usd/journal',
				pathname: '/en/usd/journal?type=interview',
				breadcrumbs: [],
				roleLabels: {},
			}),
		);
		await generateMetadata(props({ type: 'interview' }));

		expect(loadJournalOverview).toHaveBeenCalledWith('en', 'USD', { type: 'interview' });
		expect(getPageMetadata).toHaveBeenCalledWith('en', 'journal', { title: 'Interviews', description: 'Talks' });
	});
});
