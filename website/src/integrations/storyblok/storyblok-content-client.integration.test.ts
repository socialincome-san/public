const mockGet = jest.fn();
const mockStoryblokInit = jest.fn().mockImplementation(() => ({ storyblokApi: { get: mockGet, getAll: jest.fn() } }));

jest.mock('@storyblok/js', () => ({
	StoryblokClient: jest.fn(),
	apiPlugin: {},
	storyblokInit: mockStoryblokInit,
}));

import { fetchStoryblokStory } from './storyblok-content.integration';

const story = { data: { story: { slug: 'mission' } } };
const spaceVersion = (version: number) => ({ data: { space: { version } } });

// The latest cv is kept per module instance, so each test starts long after the previous one
let testStartMs = 0;
const setNow = (offsetMs: number) => jest.spyOn(Date, 'now').mockReturnValue(testStartMs + offsetMs);

describe('shared Storyblok content client', () => {
	beforeEach(() => {
		process.env.STORYBLOK_PREVIEW_TOKEN = 'synthetic-token';
		delete process.env.E2E_STORYBLOK_MOCK;
		mockGet.mockReset();
		testStartMs += 60_000;
	});

	afterEach(() => jest.restoreAllMocks());

	afterAll(() => {
		delete process.env.STORYBLOK_PREVIEW_TOKEN;
	});

	// First, before any lookup succeeded on this module instance
	it('still reads the content when the content version cannot be fetched', async () => {
		setNow(0);
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGet.mockRejectedValueOnce({ status: 429 }).mockResolvedValueOnce(story);

		await expect(fetchStoryblokStory('pages/mission', { version: 'published' })).resolves.toEqual({
			success: true,
			data: { slug: 'mission' },
		});
		expect(mockGet).toHaveBeenLastCalledWith('cdn/stories/pages/mission', { version: 'published' });
	});

	it('requests the latest content version, so reads after a publish get the new content from the CDN cache', async () => {
		setNow(0);
		mockGet.mockResolvedValueOnce(spaceVersion(101)).mockResolvedValueOnce(story);

		await expect(fetchStoryblokStory('pages/mission', { version: 'published' })).resolves.toEqual({
			success: true,
			data: { slug: 'mission' },
		});

		expect(mockStoryblokInit).toHaveBeenCalledWith(
			expect.objectContaining({
				accessToken: 'synthetic-token',
				apiOptions: { cache: { type: 'none', cv: 'manual' } },
			}),
		);
		expect(mockGet).toHaveBeenNthCalledWith(1, 'cdn/spaces/me');
		expect(mockGet).toHaveBeenNthCalledWith(2, 'cdn/stories/pages/mission', { version: 'published', cv: 101 });
	});

	it('looks the content version up again only after a few seconds', async () => {
		setNow(0);
		mockGet.mockResolvedValueOnce(spaceVersion(101)).mockResolvedValueOnce(story).mockResolvedValueOnce(story);
		await fetchStoryblokStory('pages/mission', { version: 'published' });
		setNow(5_000);
		await fetchStoryblokStory('pages/mission', { version: 'published' });

		setNow(5_001);
		mockGet.mockResolvedValueOnce(spaceVersion(102)).mockResolvedValueOnce(story);
		await fetchStoryblokStory('pages/mission', { version: 'published' });

		expect(mockGet.mock.calls).toEqual([
			['cdn/spaces/me'],
			['cdn/stories/pages/mission', { version: 'published', cv: 101 }],
			['cdn/stories/pages/mission', { version: 'published', cv: 101 }],
			['cdn/spaces/me'],
			['cdn/stories/pages/mission', { version: 'published', cv: 102 }],
		]);
	});

	it('keeps the last content version when the lookup fails', async () => {
		setNow(0);
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGet.mockResolvedValueOnce(spaceVersion(101)).mockResolvedValueOnce(story);
		await fetchStoryblokStory('pages/mission', { version: 'published' });

		setNow(5_001);
		mockGet.mockRejectedValueOnce({ status: 429 }).mockResolvedValueOnce(story);
		await fetchStoryblokStory('pages/mission', { version: 'published' });

		expect(mockGet).toHaveBeenLastCalledWith('cdn/stories/pages/mission', { version: 'published', cv: 101 });
	});

	it('reads drafts without looking up the content version', async () => {
		setNow(0);
		mockGet.mockResolvedValueOnce(story);

		await fetchStoryblokStory('pages/mission', { version: 'draft' });

		expect(mockGet.mock.calls).toEqual([['cdn/stories/pages/mission', { version: 'draft' }]]);
	});
});
