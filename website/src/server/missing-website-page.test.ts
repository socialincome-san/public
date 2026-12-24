import { getLatestPublishedPageLinks } from '@/modules/storyblok-content/storyblok-content.service';
import { readdirSync } from 'fs';
import path from 'path';

jest.mock('@/modules/storyblok-content/storyblok-content.service', () => ({ getLatestPublishedPageLinks: jest.fn() }));

const page = (slug: string) => ({ uuid: slug, slug, is_folder: false, published: true });

// Routes of their own that only exist while their Storyblok story is published
const STORY_ROUTES = ['open-research/country-eligibility', 'payback'];

const WEBSITE_APP_DIR = path.join(__dirname, '../app/[lang]/[currency]');

const getRoutePatterns = () =>
	readdirSync(WEBSITE_APP_DIR, { recursive: true, encoding: 'utf8' })
		.filter((file) => /(^|\/)(page|route)\.(tsx?|jsx?|mdx)$/.test(file))
		.map((file) => path.dirname(file).replace(/(^|\/)\([^/]+\)(?=\/|$)/g, ''))
		.map((pattern) => pattern.replace(/^\//, ''))
		.map((pattern) => (pattern === '.' ? '' : pattern));

// Each test gets a fresh module, because the published paths are kept in module state
const loadModule = () => {
	let loaded: typeof import('./missing-website-page') | undefined;
	jest.isolateModules(() => {
		loaded = jest.requireActual<typeof import('./missing-website-page')>('./missing-website-page');
	});
	if (!loaded) {
		throw new Error('Could not load the module');
	}

	return loaded;
};

describe('isStoryblokPagePath', () => {
	test('covers exactly the [slug] and story routes of the app folder, except previews', () => {
		const { isStoryblokPagePath } = loadModule();
		const patterns = getRoutePatterns();

		expect(patterns).toContain('[slug]/[...path]');
		for (const pattern of patterns) {
			const samplePath = pattern.replace(/\[(\.\.\.)?([^\]]+)\]/g, 'sample');
			const isSlugRoute = pattern.includes('[slug]') && !pattern.endsWith('preview');
			const isChecked = isSlugRoute || STORY_ROUTES.includes(pattern);

			expect({ pattern, checked: isStoryblokPagePath(samplePath) }).toEqual({ pattern, checked: isChecked });
		}
	});
});

describe('isMissingWebsitePage', () => {
	const waitUntil = jest.fn<void, [Promise<unknown>]>();

	beforeEach(() => {
		jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' });
		jest.mocked(getLatestPublishedPageLinks).mockReset();
		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({
			success: true,
			data: [page('pages/mission'), page('pages/journal/cash-works'), page('pages/persons/jane-doe')],
		});
	});

	afterEach(() => {
		waitUntil.mockClear();
		jest.restoreAllMocks();
		jest.useRealTimers();
	});

	test('reports only paths without a published page', async () => {
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('journal/cash-works', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('person/jane-doe', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('pages/transparency', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('journal/xyz', waitUntil)).toBe(true);
		expect(getLatestPublishedPageLinks).toHaveBeenCalledTimes(1);
	});

	test('reports the country eligibility page only while its story is not published', async () => {
		const { isMissingWebsitePage } = loadModule();
		expect(await isMissingWebsitePage('open-research/country-eligibility', waitUntil)).toBe(true);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({
			success: true,
			data: [page('pages/open-research/country-eligibility')],
		});
		const { isMissingWebsitePage: isMissingWithStory } = loadModule();
		expect(await isMissingWithStory('open-research/country-eligibility', waitUntil)).toBe(false);
	});

	test('does not serve the journal overview story as an article', async () => {
		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({
			success: true,
			data: [page('pages/journal/journal'), page('pages/journal/cash-works')],
		});
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('journal', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('journal/journal', waitUntil)).toBe(true);
	});

	test('never reports routes that are not Storyblok pages', async () => {
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('dashboard/profile', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('xyz-not-a-page-123/preview', waitUntil)).toBe(false);
		expect(getLatestPublishedPageLinks).not.toHaveBeenCalled();
	});

	test('reports goal pages only for goals that do not exist', async () => {
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('sdg', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('sdg/sdg1', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('sdg/sdg17', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('sdg/sdg18', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('sdg/sdg01', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('sdg/poverty', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('sdg/sdg1/extra', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('sdg/foo/bar', waitUntil)).toBe(true);
		expect(getLatestPublishedPageLinks).not.toHaveBeenCalled();
	});

	test('reports the payback page only while its story is not published', async () => {
		const { isMissingWebsitePage } = loadModule();
		expect(await isMissingWebsitePage('payback', waitUntil)).toBe(true);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: true, data: [page('pages/payback')] });
		const { isMissingWebsitePage: isMissingWithStory } = loadModule();
		expect(await isMissingWithStory('payback', waitUntil)).toBe(false);
	});

	test('reports payback pages only for audiences that do not exist', async () => {
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('payback/individuals', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('payback/companies', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('payback/preview', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('payback/foo', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('payback/individuals/extra', waitUntil)).toBe(true);
		expect(getLatestPublishedPageLinks).not.toHaveBeenCalled();
	});

	test('leaves the decision to the page when the list fails or is empty', async () => {
		const { isMissingWebsitePage } = loadModule();
		jest.mocked(getLatestPublishedPageLinks).mockResolvedValueOnce({ success: false, error: 'failed' });

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);

		const { isMissingWebsitePage: isMissingWithoutLinks } = loadModule();
		jest.mocked(getLatestPublishedPageLinks).mockResolvedValueOnce({ success: true, data: [] });

		expect(await isMissingWithoutLinks('xyz-not-a-page-123', waitUntil)).toBe(false);
	});

	test('finds a page published a moment ago before answering 404', async () => {
		jest.useFakeTimers();
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('new-page', waitUntil)).toBe(true);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: true, data: [page('pages/new-page')] });
		jest.advanceTimersByTime(11_000);

		expect(await isMissingWebsitePage('new-page', waitUntil)).toBe(false);
		expect(getLatestPublishedPageLinks).toHaveBeenCalledTimes(2);
	});

	test('asks Storyblok at most once per interval for unknown paths', async () => {
		jest.useFakeTimers();
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('junk-1', waitUntil)).toBe(true);
		jest.advanceTimersByTime(9_000);
		expect(await isMissingWebsitePage('junk-2', waitUntil)).toBe(true);
		expect(
			await Promise.all([isMissingWebsitePage('junk-3', waitUntil), isMissingWebsitePage('junk-4', waitUntil)]),
		).toEqual([true, true]);

		expect(getLatestPublishedPageLinks).toHaveBeenCalledTimes(1);
	});

	test('refreshes in the background for known pages and then drops an unpublished one', async () => {
		jest.useFakeTimers();
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(false);
		expect(waitUntil).not.toHaveBeenCalled();

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: true, data: [page('pages/other')] });
		jest.advanceTimersByTime(61_000);

		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(false);
		expect(waitUntil).toHaveBeenCalledTimes(1);
		await waitUntil.mock.lastCall?.[0];
		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(true);
	});

	test('passes everything through after a failed refresh until one succeeds again', async () => {
		jest.useFakeTimers();
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(true);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: false, error: 'failed' });
		jest.advanceTimersByTime(11_000);

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);
		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(false);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: true, data: [] });
		jest.advanceTimersByTime(11_000);

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);
		expect(waitUntil).toHaveBeenCalledTimes(1);
		await waitUntil.mock.lastCall?.[0];
		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);

		jest.mocked(getLatestPublishedPageLinks).mockResolvedValue({ success: true, data: [page('pages/mission')] });
		jest.advanceTimersByTime(11_000);

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);
		await waitUntil.mock.lastCall?.[0];
		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(true);
		expect(await isMissingWebsitePage('mission', waitUntil)).toBe(false);
	});

	test('does nothing outside production, where unpublished pages render from their draft', async () => {
		jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'development' });
		const { isMissingWebsitePage } = loadModule();

		expect(await isMissingWebsitePage('xyz-not-a-page-123', waitUntil)).toBe(false);
		expect(getLatestPublishedPageLinks).not.toHaveBeenCalled();
	});
});
