import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk } from '@/lib/result';
import { runInNewContext } from 'node:vm';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Announcement } from './announcement';
import { SiteAnnouncement } from './site-announcement';

type StoryRequest = { storyPath: string; language: string };

const mockGetStory = jest.fn<Promise<unknown>, [StoryRequest]>();
const mockCacheLife = jest.fn<void, unknown[]>();

jest.mock('next/cache', () => ({ cacheLife: (...args: unknown[]) => mockCacheLife(...args) }));
jest.mock('next-intl/server', () => ({ getTranslations: jest.fn().mockResolvedValue((key: string) => key) }));
jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getStoryWithFallbackAction: (request: StoryRequest) => mockGetStory(request),
}));
jest.mock('./announcement-banner', () => ({
	AnnouncementBanner: ({ announcement }: { announcement: Announcement }) => <div data-announcement={announcement.id} />,
}));

// The time comes from the fake timers of each test.
delete process.env.NEXT_PUBLIC_FIXED_TIME;

const MINUTE = 60_000;
const startsAt = Date.UTC(2026, 11, 1, 7, 0);
const endsAt = Date.UTC(2026, 11, 31, 22, 59);
const window = { announcementStart: '2026-12-01 07:00', announcementEnd: '2026-12-31 22:59' };

const layout = (text: string, fields: Partial<Layout> = {}): Layout => ({
	component: 'layout',
	_uid: 'layout',
	footerMenu: [],
	announcementEnabled: true,
	announcementText: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
	...fields,
});

const render = async (
	time: number,
	fields: Partial<Layout> = {},
	{ lang = 'en', currency = 'CHF' }: { lang?: WebsiteLanguage; currency?: WebsiteCurrency } = {},
) => {
	jest.useFakeTimers({ now: time });
	mockGetStory.mockImplementation(({ language }) =>
		Promise.resolve(
			resultOk({ content: layout(language === 'en' ? 'Donate before the year ends.' : 'Spenden vor Jahresende.', fields) }),
		),
	);

	return renderToStaticMarkup(await SiteAnnouncement({ lang, currency }));
};

const bannerId = (markup: string) => /data-announcement="([0-9a-f]{12})"/.exec(markup)?.[1];

const blockedStorage = (): never => {
	throw new Error('The operation is insecure.');
};

// Runs the script of the page as a browser does at that time, and tells whether it hid the announcement.
const hidesBeforePaint = (markup: string, time: number, readStored: () => string | null) => {
	const script = /<script>(.*)<\/script>/.exec(markup)?.[1];
	if (!script) {
		throw new Error('The page has no script.');
	}
	const attributes: string[] = [];
	const browser = {
		Date: { now: () => time },
		document: { documentElement: { setAttribute: (name: string) => attributes.push(name) } },
	};
	Object.defineProperty(browser, 'localStorage', {
		get: () => {
			const stored = readStored();

			return { getItem: (key: string) => (key === 'announcement-dismissed' ? stored : null) };
		},
	});
	runInNewContext(script, browser);

	return attributes.includes('data-announcement-hidden');
};

describe('SiteAnnouncement', () => {
	afterEach(() => {
		jest.useRealTimers();
		jest.clearAllMocks();
	});

	it('shows an announcement without dates at any time, without reading the clock', async () => {
		expect(bannerId(await render(0))).toBeDefined();
		expect(mockCacheLife).not.toHaveBeenCalled();
	});

	it('shows a scheduled announcement from its start until its end', async () => {
		expect(await render(startsAt - 1, window)).toBe('');
		expect(bannerId(await render(startsAt, window))).toBeDefined();
		expect(bannerId(await render(endsAt - 1, window))).toBeDefined();
		expect(await render(endsAt, window)).toBe('');
	});

	it('shows one with only a start or only an end on the open side', async () => {
		expect(await render(startsAt - 1, { announcementStart: window.announcementStart })).toBe('');
		expect(bannerId(await render(endsAt + 1, { announcementStart: window.announcementStart }))).toBeDefined();
		expect(bannerId(await render(startsAt - 1, { announcementEnd: window.announcementEnd }))).toBeDefined();
		expect(await render(endsAt, { announcementEnd: window.announcementEnd })).toBe('');
	});

	it.each([
		['long before the start', startsAt - 30 * 24 * 60 * MINUTE, 900],
		['ten minutes before the start', startsAt - 10 * MINUTE, 600],
		['ten seconds before the start', startsAt - 10_000, 60],
		['in the middle of the window', startsAt + 24 * 60 * MINUTE, 900],
		['ten minutes before the end', endsAt - 10 * MINUTE, 600],
		['after the end', endsAt + MINUTE, 900],
	])('keeps a page %s for %s seconds', async (_when, time, seconds) => {
		await render(time, window);

		expect(mockCacheLife).toHaveBeenCalledWith({ revalidate: seconds });
	});

	it('is only shown for its currencies', async () => {
		expect(bannerId(await render(0, { announcementCurrencies: ['CHF'] }, { currency: 'CHF' }))).toBeDefined();
		expect(await render(0, { announcementCurrencies: ['CHF'] }, { currency: 'EUR' })).toBe('');
	});

	it('is not shown while switched off or when the layout cannot be read', async () => {
		expect(await render(0, { announcementEnabled: false })).toBe('');

		mockGetStory.mockResolvedValue(resultFail('Could not load story.'));

		expect(renderToStaticMarkup(await SiteAnnouncement({ lang: 'en', currency: 'CHF' }))).toBe('');
	});

	it('is the same announcement in every language, so closing it once is enough', async () => {
		const english = bannerId(await render(startsAt, window));

		expect(english).toBeDefined();
		expect(bannerId(await render(startsAt, window, { lang: 'de' }))).toBe(english);
		expect(mockGetStory).toHaveBeenCalledWith({ storyPath: 'globals/layout', language: 'de' });
		expect(mockGetStory).toHaveBeenCalledWith({ storyPath: 'globals/layout', language: 'en' });
	});

	it('hides it before the first paint for visitors who closed it', async () => {
		const markup = await render(startsAt, window);
		const id = bannerId(markup) ?? '';

		expect(hidesBeforePaint(markup, startsAt, () => id)).toBe(true);
		expect(hidesBeforePaint(markup, startsAt, () => null)).toBe(false);
		expect(hidesBeforePaint(markup, startsAt, () => 'an-older-announcement')).toBe(false);
		expect(hidesBeforePaint(markup, startsAt, blockedStorage)).toBe(false);
	});

	it('hides it before the first paint on a cached page that arrives after the end', async () => {
		const markup = await render(endsAt - 1, window);

		expect(hidesBeforePaint(markup, endsAt - 1, () => null)).toBe(false);
		expect(hidesBeforePaint(markup, endsAt, () => null)).toBe(true);
		expect(hidesBeforePaint(markup, endsAt, blockedStorage)).toBe(true);
	});

	it('needs no script when it can neither be closed nor end', async () => {
		expect(await render(0, { announcementDismissible: false })).not.toContain('<script');
		expect(await render(0, { announcementDismissible: false, announcementEnd: window.announcementEnd })).toContain(
			'<script',
		);
	});
});
