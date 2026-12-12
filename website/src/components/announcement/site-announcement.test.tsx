import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk } from '@/lib/result';
import { runInNewContext } from 'node:vm';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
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

const renderPage = async (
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

	return SiteAnnouncement({ lang, currency });
};

const render = async (...page: Parameters<typeof renderPage>) => renderToStaticMarkup(await renderPage(...page));

const bannerId = (markup: string) => /data-announcement="([0-9a-f]{12})"/.exec(markup)?.[1];

const blockedStorage = (): never => {
	throw new Error('The operation is insecure.');
};

type ScriptAttribute = `data-${string}`;
type ScriptProps = { dangerouslySetInnerHTML: { __html: string } } & Record<ScriptAttribute, string | number | undefined>;

const isScript = (node: ReactNode): node is ReactElement<ScriptProps> =>
	isValidElement<ScriptProps>(node) && node.type === 'script';

// The page is a fragment of the script, where it needs one, and the banner.
const scriptOf = (page: ReactNode) =>
	(isValidElement<{ children: ReactNode[] }>(page) ? page.props.children : []).find(isScript);

// Runs the script of the page as a browser does at that time, and tells whether it hid the announcement.
const hidesBeforePaint = (page: ReactNode, time: number, readStored: () => string | null) => {
	const script = scriptOf(page);
	if (!script) {
		throw new Error('The page has no script.');
	}
	const attributes: string[] = [];
	const browser = {
		Date: { now: () => time },
		document: {
			// The browser gets every attribute of the tag as text
			currentScript: {
				getAttribute: (name: ScriptAttribute) => {
					const value = script.props[name];

					return value === undefined ? null : String(value);
				},
			},
			documentElement: { setAttribute: (name: string) => attributes.push(name) },
		},
	};
	Object.defineProperty(browser, 'localStorage', {
		get: () => {
			const stored = readStored();

			return { getItem: (key: string) => (key === 'announcement-dismissed' ? stored : null) };
		},
	});
	runInNewContext(script.props.dangerouslySetInnerHTML.__html, browser);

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
		['long before the start', startsAt - 30 * 24 * 60 * MINUTE, { revalidate: 3 * 60 * 60, expire: 30 * 24 * 60 * 60 }],
		['ten minutes before the start', startsAt - 10 * MINUTE, { revalidate: 600, expire: 600 }],
		// Next.js would render an entry that expires within five minutes on every request
		['ten seconds before the start', startsAt - 10_000, { revalidate: 60, expire: 300 }],
		['in the middle of the window', startsAt + 24 * 60 * MINUTE, { revalidate: 3 * 60 * 60 }],
		['ten minutes before the end', endsAt - 10 * MINUTE, { revalidate: 600 }],
		['after the end', endsAt + MINUTE, { revalidate: 3 * 60 * 60 }],
	])('gives a page %s the cache life %o, which only expires at the start', async (_when, time, life) => {
		await render(time, window);

		expect(mockCacheLife).toHaveBeenCalledWith(life);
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
		const page = await renderPage(startsAt, window);
		const id = bannerId(renderToStaticMarkup(page)) ?? '';

		expect(hidesBeforePaint(page, startsAt, () => id)).toBe(true);
		expect(hidesBeforePaint(page, startsAt, () => null)).toBe(false);
		expect(hidesBeforePaint(page, startsAt, () => 'an-older-announcement')).toBe(false);
		expect(hidesBeforePaint(page, startsAt, blockedStorage)).toBe(false);
	});

	it('does not hide it before the first paint for visitors who closed it before editors made it one that cannot be closed', async () => {
		const closable = await renderPage(startsAt, window);
		const id = bannerId(renderToStaticMarkup(closable)) ?? '';
		const page = await renderPage(startsAt, { ...window, announcementDismissible: false });

		expect(bannerId(renderToStaticMarkup(page))).toBe(id);
		expect(hidesBeforePaint(page, startsAt, () => id)).toBe(false);
		expect(hidesBeforePaint(page, endsAt, () => id)).toBe(true);
	});

	it('hides it before the first paint on a cached page that arrives after the end', async () => {
		const page = await renderPage(endsAt - 1, window);

		expect(hidesBeforePaint(page, endsAt - 1, () => null)).toBe(false);
		expect(hidesBeforePaint(page, endsAt, () => null)).toBe(true);
		expect(hidesBeforePaint(page, endsAt, blockedStorage)).toBe(true);
	});

	it('runs the same code for every announcement: its values are attributes of the tag', async () => {
		const first = scriptOf(await renderPage(startsAt, window));
		const second = scriptOf(await renderPage(startsAt, { announcementEnd: '2027-01-31 22:59' }));

		expect(first?.props).toMatchObject({ 'data-storage-key': 'announcement-dismissed', 'data-ends-at': endsAt });
		expect(second?.props['data-id']).not.toBe(first?.props['data-id']);
		expect(second?.props.dangerouslySetInnerHTML).toEqual(first?.props.dangerouslySetInnerHTML);
	});

	it('needs no script when it can neither be closed nor end', async () => {
		expect(await render(0, { announcementDismissible: false })).not.toContain('<script');
		expect(await render(0, { announcementDismissible: false, announcementEnd: window.announcementEnd })).toContain(
			'<script',
		);
	});
});
