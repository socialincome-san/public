const mockGet = jest.fn();
const mockStoryblokInit = jest.fn().mockImplementation(() => ({ storyblokApi: { get: mockGet, getAll: jest.fn() } }));

jest.mock('@storyblok/js', () => ({
	StoryblokClient: jest.fn(),
	apiPlugin: {},
	storyblokInit: mockStoryblokInit,
}));

import { fetchStoryblokStory } from './storyblok-content.integration';

describe('shared Storyblok content client', () => {
	beforeEach(() => {
		process.env.STORYBLOK_PREVIEW_TOKEN = 'synthetic-token';
		delete process.env.E2E_STORYBLOK_MOCK;
	});

	afterAll(() => {
		delete process.env.STORYBLOK_PREVIEW_TOKEN;
	});

	it('never pins a content version, so reads after a publish get the latest content', async () => {
		mockGet.mockResolvedValueOnce({ data: { story: { slug: 'mission' } } });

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
		expect(mockGet).toHaveBeenCalledWith('cdn/stories/pages/mission', { version: 'published' });
	});
});
