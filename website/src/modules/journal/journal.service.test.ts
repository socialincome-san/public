import { defaultLanguage } from '@/lib/i18n/utils';

const mockGetOverviewArticleTypes = jest.fn();
const mockGetPrimaryRoleLabels = jest.fn();
const mockGetCircleLabels = jest.fn();
const mockGetProjectLabels = jest.fn();
const mockGetWorkStyleLabels = jest.fn();
const mockGetTag = jest.fn();
const mockGetArticleType = jest.fn();
const mockGetArticlesByTag = jest.fn();
const mockGetArticlesByArticleType = jest.fn();
const mockGetLatestArticlesByTag = jest.fn();
const mockGetLatestArticlesByArticleType = jest.fn();
const mockGetLatestArticlesByAuthor = jest.fn();
const mockGetArticlesByAuthor = jest.fn();
const mockGetOverviewArticles = jest.fn();
const mockGetArticleCountByTagForDefaultLang = jest.fn();
const mockGetArticleCountByArticleTypeForDefaultLang = jest.fn();
const mockGetArticleCountByAuthorForDefaultLang = jest.fn();
const mockGetOverviewArticlesCountForDefaultLang = jest.fn();
const mockGetArticle = jest.fn();
const mockGetPerson = jest.fn();
const mockGetRelativeArticles = jest.fn();
const mockGetLatestJournalArticles = jest.fn();
const mockGetArticlesByUuids = jest.fn();
const mockGetAllPersons = jest.fn();
const mockGetPersonContributions = jest.fn();
const mockGetPersonAssessments = jest.fn();
const mockGetPullRequestContributions = jest.fn();
const mockGetPersonDocuments = jest.fn();
const mockGetPersonCampaigns = jest.fn();

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({
	getOverviewArticleTypes: mockGetOverviewArticleTypes,
	getPrimaryRoleLabels: mockGetPrimaryRoleLabels,
	getCircleLabels: mockGetCircleLabels,
	getProjectLabels: mockGetProjectLabels,
	getWorkStyleLabels: mockGetWorkStyleLabels,
	getTag: mockGetTag,
	getArticleType: mockGetArticleType,
	getArticlesByTag: mockGetArticlesByTag,
	getArticlesByArticleType: mockGetArticlesByArticleType,
	getLatestArticlesByTag: mockGetLatestArticlesByTag,
	getLatestArticlesByArticleType: mockGetLatestArticlesByArticleType,
	getLatestArticlesByAuthor: mockGetLatestArticlesByAuthor,
	getArticlesByAuthor: mockGetArticlesByAuthor,
	getOverviewArticles: mockGetOverviewArticles,
	getArticleCountByTagForDefaultLang: mockGetArticleCountByTagForDefaultLang,
	getArticleCountByArticleTypeForDefaultLang: mockGetArticleCountByArticleTypeForDefaultLang,
	getArticleCountByAuthorForDefaultLang: mockGetArticleCountByAuthorForDefaultLang,
	getOverviewArticlesCountForDefaultLang: mockGetOverviewArticlesCountForDefaultLang,
	getArticle: mockGetArticle,
	getPerson: mockGetPerson,
	getRelativeArticles: mockGetRelativeArticles,
	getLatestJournalArticles: mockGetLatestJournalArticles,
	getArticlesByUuids: mockGetArticlesByUuids,
	getAllPersons: mockGetAllPersons,
}));

jest.mock('@/modules/community/community.cache', () => ({
	getPersonContributions: mockGetPersonContributions,
	getPersonAssessments: mockGetPersonAssessments,
	getPersonDocuments: mockGetPersonDocuments,
}));

jest.mock('@/modules/campaigns/campaign.cache', () => ({
	getPersonCampaigns: mockGetPersonCampaigns,
}));

jest.mock('@/modules/github/github.cache', () => ({
	getPullRequestContributions: mockGetPullRequestContributions,
}));

import {
	getJournalArticlePageData,
	getJournalArticlesByArticleType,
	getJournalArticlesByAuthor,
	getJournalArticlesByTag,
	getJournalAuthorArticleCounts,
	getJournalOverviewPageData,
	getJournalPersonPageData,
} from './journal.service';

const labels = {
	homeLabel: 'Home',
	journalLabel: 'Journal',
	overviewTitle: 'Stories',
	overviewDescription: 'The latest stories',
};

const author = {
	uuid: 'author-1',
	slug: 'ada',
	content: {
		firstName: 'Ada',
		lastName: 'Lovelace',
		fullName: 'Ada Lovelace',
	},
};

const articleType = {
	uuid: 'type-1',
	slug: 'interview',
	name: 'Interview',
	content: {
		value: 'Interview',
		description: ' Conversations ',
	},
};

const article = {
	id: 1,
	uuid: 'article-1',
	slug: 'a-story',
	content: {
		title: 'A story',
		subtitle: 'with context',
		author,
		type: articleType,
		tags: [{ uuid: 'tag-1', slug: 'impact', content: { value: 'Impact' } }],
	},
};

beforeEach(() => {
	jest.clearAllMocks();
	mockGetOverviewArticleTypes.mockResolvedValue({ success: true, data: [articleType] });
	mockGetPrimaryRoleLabels.mockResolvedValue({ success: true, data: { editor: 'Editor' } });
	mockGetCircleLabels.mockResolvedValue({ success: true, data: { 'tech-circle': 'tech-circle' } });
	mockGetProjectLabels.mockResolvedValue({ success: true, data: { legal: 'Legal' } });
	mockGetWorkStyleLabels.mockResolvedValue({ success: true, data: { 'Ad Hoc': 'Spontan' } });
	mockGetArticlesByTag.mockResolvedValue({ success: true, data: [article] });
	mockGetArticlesByArticleType.mockResolvedValue({ success: true, data: [article] });
	mockGetLatestArticlesByTag.mockResolvedValue({ success: true, data: [article] });
	mockGetLatestArticlesByArticleType.mockResolvedValue({ success: true, data: [article] });
	mockGetLatestArticlesByAuthor.mockResolvedValue({ success: true, data: [article] });
	mockGetArticlesByAuthor.mockResolvedValue({ success: true, data: [article] });
	mockGetOverviewArticles.mockResolvedValue({ success: true, data: [article] });
	mockGetArticleCountByTagForDefaultLang.mockResolvedValue({ success: true, data: 2 });
	mockGetArticleCountByArticleTypeForDefaultLang.mockResolvedValue({ success: true, data: 2 });
	mockGetArticleCountByAuthorForDefaultLang.mockResolvedValue({ success: true, data: 2 });
	mockGetOverviewArticlesCountForDefaultLang.mockResolvedValue({ success: true, data: 2 });
	mockGetArticle.mockResolvedValue({ success: true, data: article });
	mockGetPerson.mockResolvedValue({ success: true, data: author });
	mockGetRelativeArticles.mockResolvedValue({ success: true, data: [article] });
	mockGetAllPersons.mockResolvedValue({ success: true, data: [] });
	mockGetPersonContributions.mockResolvedValue({ success: true, data: [] });
	mockGetPersonAssessments.mockResolvedValue({ success: true, data: [] });
	mockGetPersonDocuments.mockResolvedValue({ success: true, data: [] });
	mockGetPersonCampaigns.mockResolvedValue({ success: true, data: { raisedAmount: 0, items: [] } });
});

describe('getJournalOverviewPageData', () => {
	test('resolves tag filters, breadcrumbs, and translated pagination', async () => {
		mockGetTag.mockResolvedValue({
			success: true,
			data: {
				uuid: 'tag-1',
				slug: 'impact',
				content: { value: 'Impact', description: ' Positive change ' },
			},
		});

		const result = await getJournalOverviewPageData({
			lang: 'de',
			currency: 'CHF',
			labels,
			filter: { tagSlug: 'impact' },
		});

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}
		expect(result.data).toMatchObject({
			articles: [article],
			activeTagSlug: 'impact',
			pageTitle: 'Impact',
			pageDescription: 'Positive change',
			pathname: '/de/chf/journal?tag=impact',
			showMoreArticlesLink: true,
			breadcrumbs: [
				{ label: 'Home', href: '/de/chf' },
				{ label: 'Journal', href: '/de/chf/journal' },
				{ label: 'Impact', href: '/de/chf/journal?tag=impact' },
			],
		});
		expect(mockGetArticlesByTag).toHaveBeenCalledWith('tag-1', 'de');
	});

	test('summarizes the unfiltered journal and every article type with its newest authors, without the team byline', async () => {
		const team = { uuid: 'team', slug: 'team', content: { firstName: 'Social Income', lastName: 'Team', fullName: 'Team' } };
		const coAuthor = { uuid: 'author-2', content: { firstName: 'Grace', lastName: 'Hopper', fullName: 'Grace Hopper' } };
		const newest = {
			...article,
			uuid: 'article-2',
			content: { ...article.content, author: coAuthor, coAuthors: [author, team] },
		};
		mockGetOverviewArticles.mockResolvedValue({ success: true, data: [newest, article, article] });

		const result = await getJournalOverviewPageData({ lang: defaultLanguage, currency: 'CHF', labels });

		expect(result.success && result.data.allArticlesSummary).toEqual({
			count: 3,
			latestAuthors: [
				{ name: 'Grace Hopper', avatarSrc: undefined },
				{ name: 'Ada Lovelace', avatarSrc: undefined },
			],
		});
		expect(result.success && result.data.articleTypeSummaries).toEqual({
			interview: { count: 1, latestAuthors: [{ name: 'Ada Lovelace', avatarSrc: undefined }] },
		});
	});

	test('does not request a second count in the default language', async () => {
		await getJournalOverviewPageData({
			lang: defaultLanguage,
			currency: 'CHF',
			labels,
		});

		expect(mockGetOverviewArticlesCountForDefaultLang).not.toHaveBeenCalled();
	});

	test('returns a stable error when loading throws', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGetOverviewArticleTypes.mockRejectedValue(new Error('provider details'));

		await expect(getJournalOverviewPageData({ lang: 'de', currency: 'CHF', labels })).resolves.toEqual({
			success: false,
			error: 'Could not load journal overview',
			status: undefined,
		});
		consoleError.mockRestore();
	});
});

describe('getJournalArticlePageData', () => {
	test('resolves authors with their article count, related articles and article breadcrumbs', async () => {
		const result = await getJournalArticlePageData({
			lang: 'de',
			currency: 'CHF',
			slug: 'a-story',
			parentLabel: 'Journal',
			homeLabel: 'Home',
		});

		expect(result).toEqual({
			success: true,
			data: {
				story: article,
				authors: [{ person: author, articleCount: 2 }],
				relatedArticles: [article],
				breadcrumbs: [
					{ label: 'Home', href: '/de/chf' },
					{ label: 'Journal', href: '/de/chf/journal' },
					{ label: 'A story', href: '/de/chf/journal/a-story' },
				],
				roleLabels: { editor: 'Editor' },
				circleLabels: { 'tech-circle': 'tech-circle' },
			},
			status: undefined,
		});
		expect(mockGetRelativeArticles).toHaveBeenCalledWith(['author-1'], 1, ['tag-1'], 'de', 3);
		expect(mockGetArticleCountByAuthorForDefaultLang).toHaveBeenCalledWith('author-1');
	});
});

const volunteer = (uuid: string, circles: string[], overrides: Record<string, unknown> = {}) => ({
	uuid,
	slug: uuid,
	content: {
		volunteerStatus: 'active',
		activeCircleMember: circles,
		avatar: { filename: `${uuid}.jpg` },
		...overrides,
	},
});

describe('getJournalPersonPageData', () => {
	test('teases other active volunteers with a portrait, those from shared circles first', async () => {
		mockGetPerson.mockResolvedValue({
			success: true,
			data: { ...author, content: { ...author.content, activeCircleMember: ['tech'] } },
		});
		mockGetAllPersons.mockResolvedValue({
			success: true,
			data: [
				volunteer('other-circle', ['finance']),
				volunteer('same-circle', ['tech']),
				volunteer('inactive', ['tech'], { volunteerStatus: 'inactive' }),
				volunteer('no-portrait', ['tech'], { avatar: { filename: '' } }),
				volunteer('author-1', ['tech']),
			],
		});

		const result = await getJournalPersonPageData({
			lang: 'de',
			currency: 'CHF',
			slug: 'ada',
		});

		expect(result.success && result.data.otherPersons.map((person) => person.uuid)).toEqual(['same-circle', 'other-circle']);
	});

	test('counts the active and former volunteers linked to a university', async () => {
		mockGetAllPersons.mockResolvedValue({
			success: true,
			data: [
				volunteer('author-1', [], { universities: ['eth', 'hsg'] }),
				volunteer('former', [], { volunteerStatus: 'inactive', universities: ['eth'] }),
				volunteer('guest-author', [], { volunteerStatus: '', universities: ['eth'] }),
				volunteer('none', []),
			],
		});

		const result = await getJournalPersonPageData({ lang: 'en', currency: 'CHF', slug: 'ada' });

		expect(result.success && result.data.universityVolunteerCounts).toEqual({ eth: 2, hsg: 1 });
	});

	test('resolves articles, option labels and pagination', async () => {
		const result = await getJournalPersonPageData({
			lang: 'de',
			currency: 'CHF',
			slug: 'ada',
		});

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}
		expect(result.data).toMatchObject({
			person: author,
			articles: [article],
			roleLabels: { editor: 'Editor' },
			circleLabels: { 'tech-circle': 'tech-circle' },
			projectLabels: { legal: 'Legal' },
			workStyleLabels: { 'Ad Hoc': 'Spontan' },
			showMoreArticlesLink: true,
			pathname: '/de/chf/person/ada',
			neighbors: null,
			activePeopleCount: 0,
		});
	});

	test('steps previous and next only through the active volunteers, by first name', async () => {
		mockGetAllPersons.mockResolvedValue({
			success: true,
			data: [volunteer('zoe', []), volunteer('author-1', []), volunteer('bea', [], { volunteerStatus: 'inactive' })].map(
				(person, index) => ({
					...person,
					content: { ...person.content, firstName: ['Zoe', 'Ada', 'Bea'][index], lastName: '' },
				}),
			),
		});

		const result = await getJournalPersonPageData({ lang: 'en', currency: 'CHF', slug: 'ada' });

		expect(result.success && result.data.activePeopleCount).toBe(2);
		expect(result.success && [result.data.neighbors?.previous.uuid, result.data.neighbors?.next.uuid]).toEqual([
			'zoe',
			'zoe',
		]);
	});
});

describe('getJournalPersonPageData campaigns', () => {
	const request = { lang: 'en', currency: 'USD', slug: 'ada' } as const;

	test('loads the campaigns of the person in the currency of the visitor', async () => {
		const campaigns = { raisedAmount: 120, items: [{ id: 'c1', title: 'Run', href: '/run', isActive: true }] };
		mockGetPersonCampaigns.mockResolvedValue({ success: true, data: campaigns });

		const result = await getJournalPersonPageData(request);

		expect(mockGetPersonCampaigns).toHaveBeenCalledWith('author-1', 'en', 'USD');
		expect(result.success && result.data.campaigns).toEqual(campaigns);
		expect(result.success && result.data.campaignsUnavailable).toBe(false);
	});

	test('renders the page without campaigns when they cannot be loaded', async () => {
		mockGetPersonCampaigns.mockResolvedValue({ success: false, error: 'Could not load the person campaigns.' });

		const result = await getJournalPersonPageData(request);

		expect(result.success && result.data.campaigns).toEqual({ raisedAmount: 0, items: [] });
		expect(result.success && result.data.campaignsUnavailable).toBe(true);
	});
});

describe('getJournalPersonPageData code contributions', () => {
	const request = { lang: 'en', currency: 'CHF', slug: 'ada' } as const;
	const withGithubName = (githubName: string) =>
		mockGetPerson.mockResolvedValue({ success: true, data: { ...author, content: { ...author.content, githubName } } });
	const codeContributions = {
		total: 12,
		items: [{ number: 1, title: 'Fix it', url: 'https://github.com/socialincome-san/public/pull/1', role: 'author' }],
	};

	test('loads the pull requests of the GitHub name stored on the person', async () => {
		withGithubName(' ada-l ');
		mockGetPullRequestContributions.mockResolvedValue({ success: true, data: codeContributions });

		const result = await getJournalPersonPageData(request);

		expect(mockGetPullRequestContributions).toHaveBeenCalledWith('ada-l');
		expect(result.success && result.data.codeContributions).toEqual(codeContributions);
	});

	test('does not ask GitHub for a person without a GitHub name', async () => {
		withGithubName('  ');

		const result = await getJournalPersonPageData(request);

		expect(mockGetPullRequestContributions).not.toHaveBeenCalled();
		expect(result.success && result.data.codeContributions).toEqual({ total: 0, items: [] });
	});

	test('renders the page without code contributions when GitHub fails', async () => {
		withGithubName('ada-l');
		mockGetPullRequestContributions.mockResolvedValue({ success: false, error: 'GitHub API rate limit exceeded' });

		const result = await getJournalPersonPageData(request);

		expect(result.success && result.data.codeContributions).toEqual({ total: 0, items: [] });
	});
});

describe('getJournalAuthorArticleCounts', () => {
	test('counts the articles of each author', async () => {
		mockGetArticleCountByAuthorForDefaultLang.mockResolvedValueOnce({ success: true, data: 5 });

		expect(await getJournalAuthorArticleCounts(['author-1', 'author-2'])).toEqual({
			success: true,
			data: { 'author-1': 5, 'author-2': 2 },
		});
	});

	test('fails when a count cannot be loaded', async () => {
		mockGetArticleCountByAuthorForDefaultLang.mockResolvedValueOnce({
			success: false,
			error: 'Storyblok error',
			status: 500,
		});

		expect(await getJournalAuthorArticleCounts(['author-1', 'author-2'])).toMatchObject({
			success: false,
			error: 'Could not load author article counts',
		});
	});
});

describe('getJournalArticlesByTag', () => {
	test('loads the articles with the tag', async () => {
		expect(await getJournalArticlesByTag('de', 'tag-1')).toEqual({ success: true, data: [article] });
		expect(mockGetLatestArticlesByTag).toHaveBeenCalledWith('tag-1', 'de');
	});

	test('fails when the articles cannot be loaded', async () => {
		mockGetLatestArticlesByTag.mockResolvedValueOnce({ success: false, error: 'Storyblok error', status: 500 });

		expect(await getJournalArticlesByTag('de', 'tag-1')).toMatchObject({
			success: false,
			error: 'Could not load journal articles',
		});
	});
});

describe('getJournalArticlesByArticleType', () => {
	test('loads the articles of the type', async () => {
		expect(await getJournalArticlesByArticleType('de', 'type-1')).toEqual({ success: true, data: [article] });
		expect(mockGetLatestArticlesByArticleType).toHaveBeenCalledWith('type-1', 'de');
	});

	test('fails when the articles cannot be loaded', async () => {
		mockGetLatestArticlesByArticleType.mockResolvedValueOnce({ success: false, error: 'Storyblok error', status: 500 });

		expect(await getJournalArticlesByArticleType('de', 'type-1')).toMatchObject({
			success: false,
			error: 'Could not load journal articles',
		});
	});
});

describe('getJournalArticlesByAuthor', () => {
	test('loads the articles of the author', async () => {
		expect(await getJournalArticlesByAuthor('de', 'person-1')).toEqual({ success: true, data: [article] });
		expect(mockGetLatestArticlesByAuthor).toHaveBeenCalledWith('person-1', 'de');
	});

	test('fails when the articles cannot be loaded', async () => {
		mockGetLatestArticlesByAuthor.mockResolvedValueOnce({ success: false, error: 'Storyblok error', status: 500 });

		expect(await getJournalArticlesByAuthor('de', 'person-1')).toMatchObject({
			success: false,
			error: 'Could not load journal articles',
		});
	});
});
