const mockFetchStoryblokStoriesPage = jest.fn();
const mockFetchStoryblokLinks = jest.fn();
const mockFetchStoryblokStory = jest.fn();
const mockFetchStoryblokStories = jest.fn();

jest.mock('@/integrations/storyblok/storyblok-content.integration', () => ({
	fetchStoryblokStoriesPage: mockFetchStoryblokStoriesPage,
	fetchStoryblokLinks: mockFetchStoryblokLinks,
	fetchStoryblokStory: mockFetchStoryblokStory,
	fetchStoryblokStories: mockFetchStoryblokStories,
}));
jest.mock('@/integrations/storyblok/storyblok-campaign.integration', () => ({}));
jest.mock('@/integrations/storyblok/storyblok-program.integration', () => ({}));
jest.mock('@/integrations/storyblok/storyblok-webhook.integration', () => ({}));
jest.mock('next/headers', () => ({
	draftMode: () => Promise.resolve({ isEnabled: false }),
}));

import {
	getArticle,
	getCountries,
	getLatestArticlesByArticleType,
	getLatestArticlesByAuthor,
	getLatestArticlesByTag,
	getPagelessFolderName,
	getPublishedPageLinks,
	getSeriesArticles,
	getStoryWithFallback,
	getVolunteerOpportunities,
	getVolunteerOpportunity,
} from './storyblok-content.service';

const relation = { uuid: 'relation', content: {} };
const createArticle = (uuid: string) => ({ uuid, content: { author: relation, type: relation, tags: [relation] } });
const unresolvedArticle = { uuid: 'unresolved', content: { author: 'author-uuid', type: relation } };

describe('article by slug', () => {
	test('does not find a story of another content type, such as the journal overview', async () => {
		mockFetchStoryblokStory.mockResolvedValue({
			success: true,
			data: { uuid: 'overview', content: { component: 'journalOverview', content: [] } },
		});

		expect(await getArticle('en', 'journal')).toEqual({ success: false, error: 'Article not found', status: 404 });
	});

	test('finds an article with resolved relations', async () => {
		const article = { uuid: 'article', content: { component: 'article', author: relation, type: relation } };
		mockFetchStoryblokStory.mockResolvedValue({ success: true, data: article });

		expect(await getArticle('en', 'cash-works')).toEqual({ success: true, data: article });
	});
});

describe('latest articles by tag, article type or author', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('requests the newest tagged articles in one page', async () => {
		mockFetchStoryblokStoriesPage.mockResolvedValue({ success: true, data: { stories: [], total: 0 } });

		await getLatestArticlesByTag('tag-1', 'de');

		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledWith(
			expect.objectContaining({
				language: 'de',
				version: 'published',
				sort_by: 'first_published_at:desc',
				content_type: 'article',
				filter_query: { tags: { any_in_array: 'tag-1' } },
			}),
		);
	});

	test('filters by article type', async () => {
		mockFetchStoryblokStoriesPage.mockResolvedValue({ success: true, data: { stories: [], total: 0 } });

		await getLatestArticlesByArticleType('type-1', 'en');

		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledWith(
			expect.objectContaining({ filter_query: { type: { in: 'type-1' } } }),
		);
	});

	test('filters by author or co-author', async () => {
		mockFetchStoryblokStoriesPage.mockResolvedValue({ success: true, data: { stories: [], total: 0 } });

		await getLatestArticlesByAuthor('person-1', 'en');

		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledWith(
			expect.objectContaining({
				filter_query: { __or: [{ author: { in: 'person-1' } }, { coAuthors: { any_in_array: 'person-1' } }] },
			}),
		);
	});

	test('skips unresolved articles and keeps the newest three and a spare one', async () => {
		const stories = [unresolvedArticle, ...['a', 'b', 'c', 'd', 'e'].map(createArticle)];
		mockFetchStoryblokStoriesPage.mockResolvedValue({ success: true, data: { stories, total: stories.length } });

		const result = await getLatestArticlesByTag('tag-1', 'en');

		expect(result.success && result.data.map((article) => article.uuid)).toEqual(['a', 'b', 'c', 'd']);
	});

	test('passes Storyblok failures on', async () => {
		const failure = { success: false, error: 'Could not fetch Storyblok stories', status: 500 };
		mockFetchStoryblokStoriesPage.mockResolvedValue(failure);

		expect(await getLatestArticlesByArticleType('type-1', 'en')).toEqual(failure);
	});
});

describe('articles of a series', () => {
	const storiesPage = (stories: unknown[]) => ({ success: true, data: { stories, total: stories.length } });
	const draft = { uuid: 'c', name: 'Story name', content: { component: 'article', title: 'Myth 03', leadText: 'Secret' } };

	beforeEach(() => {
		mockFetchStoryblokStoriesPage.mockReset();
	});

	test('keeps the order and passes on only the title of an unpublished article', async () => {
		mockFetchStoryblokStoriesPage
			.mockResolvedValueOnce(storiesPage([createArticle('a'), createArticle('b')]))
			.mockResolvedValueOnce(storiesPage([draft]));

		expect(await getSeriesArticles('en', ['a', 'c', 'b', 'a'])).toEqual({
			success: true,
			data: [
				{ status: 'published', article: createArticle('a') },
				{ status: 'upcoming', uuid: 'c', title: 'Myth 03' },
				{ status: 'published', article: createArticle('b') },
			],
		});
		expect(mockFetchStoryblokStoriesPage).toHaveBeenLastCalledWith(
			expect.objectContaining({ version: 'draft', by_uuids_ordered: 'c' }),
		);
	});

	test('leaves out an unpublished article without a title instead of showing its internal name', async () => {
		mockFetchStoryblokStoriesPage
			.mockResolvedValueOnce(storiesPage([createArticle('a')]))
			.mockResolvedValueOnce(storiesPage([{ ...draft, content: { ...draft.content, title: '' } }]));

		expect(await getSeriesArticles('en', ['a', 'c'])).toEqual({
			success: true,
			data: [{ status: 'published', article: createArticle('a') }],
		});
	});

	test('shows an untranslated article in the default language instead of as upcoming', async () => {
		mockFetchStoryblokStoriesPage
			.mockResolvedValueOnce(storiesPage([]))
			.mockResolvedValueOnce(storiesPage([createArticle('a')]));

		expect(await getSeriesArticles('de', ['a'])).toEqual({
			success: true,
			data: [{ status: 'published', article: createArticle('a') }],
		});
		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledTimes(2);
	});

	test('leaves out a published article with an unpublished author instead of showing it as upcoming', async () => {
		mockFetchStoryblokStoriesPage.mockResolvedValueOnce(storiesPage([unresolvedArticle, createArticle('a')]));

		expect(await getSeriesArticles('en', ['unresolved', 'a'])).toEqual({
			success: true,
			data: [{ status: 'published', article: createArticle('a') }],
		});
		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledTimes(1);
	});

	test('does not mistake a failed request for unpublished articles', async () => {
		const failure = { success: false, error: 'Could not fetch Storyblok stories', status: 500 };
		mockFetchStoryblokStoriesPage.mockResolvedValue(failure);

		expect(await getSeriesArticles('en', ['a'])).toEqual(failure);
		expect(mockFetchStoryblokStoriesPage).toHaveBeenCalledTimes(1);
	});
});

describe('getStoryWithFallback for folders', () => {
	const notFound = { success: false, error: 'Could not fetch Storyblok story', status: 404 };
	const found = (slug: string) => ({ success: true, data: { full_slug: slug } });
	const fetchedSlugs = () => mockFetchStoryblokStory.mock.calls.map((call: unknown[]) => call[0]);

	beforeEach(() => {
		mockFetchStoryblokStory.mockReset();
		mockFetchStoryblokStory.mockImplementation((slug: string) =>
			Promise.resolve(slug.split('/').length > 3 || slug === 'pages/programs/programs' ? found(slug) : notFound),
		);
	});

	test('shows the overview story of a folder', async () => {
		expect(await getStoryWithFallback('pages/get-involved/individuals', 'en')).toEqual(
			found('pages/get-involved/individuals/individuals'),
		);
		expect(fetchedSlugs()).toEqual(['pages/get-involved/individuals', 'pages/get-involved/individuals/individuals']);
	});

	test('retries legacy folder paths with the overview they normalize to', async () => {
		expect(await getStoryWithFallback('pages/programs', 'en')).toEqual(found('pages/programs/programs'));
		expect(fetchedSlugs()).toEqual(['pages/programs', 'pages/programs/programs']);
	});

	test('does not retry an overview slug that was not found', async () => {
		expect(await getStoryWithFallback('pages/get-involved/get-involved', 'en')).toEqual(notFound);
		expect(fetchedSlugs()).toEqual(['pages/get-involved/get-involved']);
	});

	test('returns an existing overview story without retrying', async () => {
		mockFetchStoryblokStory.mockResolvedValue(found('pages/get-involved/get-involved'));

		expect(await getStoryWithFallback('pages/get-involved/get-involved', 'en')).toEqual(
			found('pages/get-involved/get-involved'),
		);
		expect(fetchedSlugs()).toEqual(['pages/get-involved/get-involved']);
	});
});

describe('getPagelessFolderName', () => {
	const folder = (slug: string, name: string) => ({
		uuid: slug,
		slug,
		name,
		is_folder: true,
		published: false,
		alternates: [
			{
				lang: 'de',
				path: '',
				name: name === 'Individuals' ? 'Privatpersonen' : null,
				published: null,
				translated_slug: slug,
			},
		],
	});
	const page = (slug: string) => ({ uuid: slug, slug, is_folder: false, published: true });

	beforeEach(() => {
		mockFetchStoryblokLinks.mockResolvedValue({
			success: true,
			data: [
				folder('pages/get-involved', 'Get involved'),
				folder('pages/get-involved/individuals', 'Individuals'),
				page('pages/get-involved/individuals/donate'),
				folder('pages/programs', 'programs'),
				page('pages/programs/programs'),
			],
		});
	});

	test('names a folder without a page in the requested language', async () => {
		expect(await getPagelessFolderName('pages/get-involved/individuals', 'de')).toEqual({
			success: true,
			data: 'Privatpersonen',
		});
	});

	test('falls back to the folder name', async () => {
		expect(await getPagelessFolderName('pages/get-involved', 'de')).toEqual({ success: true, data: 'Get involved' });
	});

	test('fails for a folder whose path has an overview page', async () => {
		expect((await getPagelessFolderName('pages/programs', 'en')).success).toBe(false);
	});
});

describe('getPublishedPageLinks', () => {
	const alternate = (translatedSlug: unknown) => ({
		lang: 'de',
		path: '',
		name: null,
		published: true,
		translated_slug: translatedSlug,
	});
	const page = (slug: string, alternates?: unknown) => ({ uuid: slug, slug, is_folder: false, published: true, alternates });

	test('drops malformed links and translations but keeps their pages', async () => {
		const pages = [
			page('pages/mission', [alternate('pages/auftrag'), alternate(null), 'broken', null]),
			page('pages/contact', 'not-a-list'),
			page('pages/team'),
			{ slug: 42, is_folder: false, published: true },
			null,
		];
		mockFetchStoryblokLinks.mockImplementation(({ starts_with }: { starts_with: string }) =>
			Promise.resolve({ success: true, data: starts_with === 'pages/' ? pages : [] }),
		);

		const result = await getPublishedPageLinks();

		expect(result.success && result.data.map((link) => [link.slug, link.alternates])).toEqual([
			['pages/mission', [alternate('pages/auftrag')]],
			['pages/contact', undefined],
			['pages/team', undefined],
		]);
	});

	test('lists the volunteer openings, which are kept outside the pages folder', async () => {
		mockFetchStoryblokLinks.mockImplementation(({ starts_with }: { starts_with: string }) =>
			Promise.resolve({ success: true, data: [page(`${starts_with}sample`)] }),
		);

		const result = await getPublishedPageLinks();

		expect(result.success && result.data.map((link) => link.slug)).toEqual([
			'pages/sample',
			'globals/volunteer-opportunities/sample',
		]);
	});

	test('fails as a whole when one folder cannot be read, so no page is taken for missing', async () => {
		mockFetchStoryblokLinks.mockImplementation(({ starts_with }: { starts_with: string }) =>
			Promise.resolve(
				starts_with === 'pages/' ? { success: true, data: [page('pages/mission')] } : { success: false, error: 'Failed.' },
			),
		);

		expect((await getPublishedPageLinks()).success).toBe(false);
	});
});

describe('getVolunteerOpportunities', () => {
	const opening = (uuid: string, slug: string, title = uuid) => ({
		uuid,
		full_slug: `globals/volunteer-opportunities/${slug}`,
		content: { component: 'volunteerOpportunity', title },
	});
	const mockPublished = (byLanguage: Record<string, ReturnType<typeof opening>[]>) =>
		mockFetchStoryblokStories.mockImplementation(({ language }: { language: string }) =>
			Promise.resolve({ success: true, data: byLanguage[language] ?? [] }),
		);
	const listed = async (language: string) => {
		const result = await getVolunteerOpportunities(language);

		return result.success ? result.data.map(({ content }) => content.title) : undefined;
	};

	test('asks for the hand-sorted order and leaves out openings in a subfolder, which have no page', async () => {
		mockPublished({ en: [opening('open', 'frontend-engineer'), opening('archived', 'archive/old-role')] });

		expect(await listed('en')).toEqual(['open']);
		expect(mockFetchStoryblokStories).toHaveBeenLastCalledWith(
			expect.objectContaining({ content_type: 'volunteerOpportunity', sort_by: 'position:asc' }),
		);
	});

	test('lists what is published in the default language, translated where a translation is published', async () => {
		mockPublished({
			en: [opening('a', 'role-a', 'Role A'), opening('b', 'role-b', 'Role B')],
			de: [opening('b', 'role-b', 'Rolle B'), opening('taken-down', 'role-c', 'Rolle C')],
		});

		expect(await listed('de')).toEqual(['Role A', 'Rolle B']);
	});
});

describe('getVolunteerOpportunity', () => {
	test('does not find a story of another content type saved in the openings folder', async () => {
		mockFetchStoryblokStory.mockResolvedValue({ success: true, data: { uuid: 'faq', content: { component: 'faq' } } });

		expect(await getVolunteerOpportunity('how-it-works', 'en')).toMatchObject({ success: false, status: 404 });
	});

	test('does not fetch a path below the folder or the reserved preview slug', async () => {
		mockFetchStoryblokStory.mockClear();

		for (const slug of ['archive/old-role', 'archive/', 'preview']) {
			expect(await getVolunteerOpportunity(slug, 'en')).toMatchObject({ success: false, status: 404 });
		}
		expect(mockFetchStoryblokStory).not.toHaveBeenCalled();
	});

	test('finds an opening', async () => {
		const story = { uuid: 'open', content: { component: 'volunteerOpportunity', title: 'Frontend Engineer' } };
		mockFetchStoryblokStory.mockResolvedValue({ success: true, data: story });

		expect(await getVolunteerOpportunity('frontend-engineer', 'en')).toEqual({ success: true, data: story });
	});
});

describe('getCountries', () => {
	const country = (uuid: string) => ({ uuid, content: { component: 'Country' } });

	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('drops translations whose default-language story is unpublished', async () => {
		mockFetchStoryblokStories.mockImplementation(({ language }: { language: string }) =>
			Promise.resolve({
				success: true,
				data: language === 'de' ? [country('ghana'), country('kenya')] : [country('ghana')],
			}),
		);

		const result = await getCountries('de');

		expect(result.success && result.data.map(({ uuid }) => uuid)).toEqual(['ghana']);
	});

	test('fails when the default-language stories cannot be fetched', async () => {
		mockFetchStoryblokStories.mockImplementation(({ language }: { language: string }) =>
			Promise.resolve(
				language === 'de' ? { success: true, data: [country('ghana')] } : { success: false, error: 'Failed.' },
			),
		);

		const result = await getCountries('de');

		expect(result.success).toBe(false);
	});
});
