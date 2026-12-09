import type { Announcement as AnnouncementBlok, Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk } from '@/lib/result';
import { runInNewContext } from 'node:vm';
import { isValidElement, Suspense, type ReactElement, type ReactNode } from 'react';
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';
import type { Announcement } from './announcement';
import { SiteAnnouncement } from './site-announcement';

type StoryRequest = { storyPath: string; language: string };

const mockGetStory = jest.fn<Promise<unknown>, [StoryRequest]>();
const mockCacheLife = jest.fn<void, unknown[]>();

const mockRequestHeaders = new Headers();
const mockRequestCookies = new Map<string, { value: string }>();

jest.mock('next/cache', () => ({ cacheLife: (...args: unknown[]) => mockCacheLife(...args) }));
jest.mock('next-intl/server', () => ({ getTranslations: jest.fn().mockResolvedValue((key: string) => key) }));
jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getStoryWithFallbackAction: (request: StoryRequest) => mockGetStory(request),
}));
jest.mock('next/headers', () => ({
	headers: () => Promise.resolve(mockRequestHeaders),
	cookies: () => Promise.resolve({ get: (name: string) => mockRequestCookies.get(name) }),
}));
jest.mock('./announcement-banner', () => ({
	AnnouncementBanner: ({ announcement, alternatives }: { announcement: Announcement; alternatives: Announcement[] }) => (
		<div data-announcement={announcement.id} data-room-for={alternatives.map(({ text }) => text[0]?.text).join(' ')}>
			{announcement.text.map((segment) => segment.text)}
		</div>
	),
}));

// The time comes from the fake timers of each test.
delete process.env.NEXT_PUBLIC_FIXED_TIME;

const MINUTE = 60_000;
const startsAt = Date.UTC(2026, 11, 1, 7, 0);
const endsAt = Date.UTC(2026, 11, 31, 22, 59);
const window = { start: '2026-12-01 07:00', end: '2026-12-31 22:59' };

type Fields = Partial<AnnouncementBlok>;

const doc = (text: string): StoryblokRichTextDoc => ({
	type: 'doc',
	content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const layout = (text: string, announcements: Fields[]): Layout => ({
	component: 'layout',
	_uid: 'layout',
	footerMenu: [],
	announcements: announcements.map((fields, index) => ({
		component: 'announcement',
		_uid: `announcement-${index}`,
		enabled: true,
		text: doc(text),
		...fields,
	})),
});

// One announcement, or several from the top
const renderPage = async (
	time: number,
	fields: Fields | Fields[] = {},
	{ lang = 'en', currency = 'CHF' }: { lang?: WebsiteLanguage; currency?: WebsiteCurrency } = {},
) => {
	jest.useFakeTimers({ now: time });
	mockGetStory.mockImplementation(({ language }) =>
		Promise.resolve(
			resultOk({
				content: layout(language === 'en' ? 'Donate before the year ends.' : 'Spenden vor Jahresende.', [fields].flat()),
			}),
		),
	);

	return SiteAnnouncement({ lang, currency });
};

const render = async (...page: Parameters<typeof renderPage>) => renderToStaticMarkup(await renderPage(...page));

const FAKE_TIMERS = [
	'Date',
	'hrtime',
	'nextTick',
	'performance',
	'queueMicrotask',
	'setImmediate',
	'clearImmediate',
	'setInterval',
	'clearInterval',
	'setTimeout',
	'clearTimeout',
] as const;

// Unlike `renderToStaticMarkup`, waits for what the page reads from the request of the visitor.
// `times`: a page that was prerendered at one time and is requested at a later one.
const renderForVisitor = async (
	geoCountry: string | undefined,
	fields: Fields | Fields[],
	chosenCountry?: string,
	times = { page: 0, request: 0 },
) => {
	mockRequestHeaders.delete('x-vercel-ip-country');
	mockRequestCookies.clear();
	if (geoCountry) {
		mockRequestHeaders.set('x-vercel-ip-country', geoCountry);
	}
	if (chosenCountry) {
		mockRequestCookies.set('si_country', { value: chosenCountry });
	}
	const page = await renderPage(times.page, fields);
	// Only the clock stays fake: React needs real timers to render
	jest.useFakeTimers({ now: times.request, doNotFake: FAKE_TIMERS.filter((timer) => timer !== 'Date') });
	const stream = await renderToReadableStream(page);
	await stream.allReady;

	return new Response(stream).text();
};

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

// What the page shows until the request of the visitor is read.
const fallbackOf = (page: ReactNode) =>
	isValidElement<{ fallback?: ReactNode }>(page) && page.type === Suspense ? page.props.fallback : undefined;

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
		expect(await render(startsAt - 1, { start: window.start })).toBe('');
		expect(bannerId(await render(endsAt + 1, { start: window.start }))).toBeDefined();
		expect(bannerId(await render(startsAt - 1, { end: window.end }))).toBeDefined();
		expect(await render(endsAt, { end: window.end })).toBe('');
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
		expect(bannerId(await render(0, { currencies: ['CHF'] }, { currency: 'CHF' }))).toBeDefined();
		expect(await render(0, { currencies: ['CHF'] }, { currency: 'EUR' })).toBe('');
	});

	it('is only shown to visitors from its countries', async () => {
		const forSwitzerlandAndGermany = { countries: ['ch', 'de'] };

		expect(bannerId(await renderForVisitor('CH', forSwitzerlandAndGermany))).toBeDefined();
		expect(bannerId(await renderForVisitor('DE', forSwitzerlandAndGermany))).toBeDefined();
		expect(bannerId(await renderForVisitor('US', forSwitzerlandAndGermany))).toBeUndefined();
		expect(bannerId(await renderForVisitor(undefined, forSwitzerlandAndGermany))).toBeUndefined();
	});

	it('counts the country a visitor chose over the one they are in', async () => {
		const forSwitzerland = { countries: ['ch'] };

		expect(bannerId(await renderForVisitor('US', forSwitzerland, 'CH'))).toBeDefined();
		expect(bannerId(await renderForVisitor('CH', forSwitzerland, 'US'))).toBeUndefined();
	});

	// `render` does not wait for the request
	it('stays part of the prerendered page without countries', async () => {
		expect(bannerId(await render(0, { countries: [] }))).toBeDefined();
		expect(bannerId(await render(0))).toBeDefined();
	});

	it('shows each visitor the announcement for their country', async () => {
		const forSwitzerlandAndFrance = [
			{ text: doc('For Switzerland.'), countries: ['ch'] },
			{ text: doc('For France.'), countries: ['fr'] },
		];

		expect(await renderForVisitor('CH', forSwitzerlandAndFrance)).toContain('For Switzerland.');
		expect(await renderForVisitor('FR', forSwitzerlandAndFrance)).toContain('For France.');
		expect(bannerId(await renderForVisitor('US', forSwitzerlandAndFrance))).toBeUndefined();
	});

	it('shows only the first of several that fit, so one for every country goes below those for some', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'] };
		const forEveryone = { text: doc('For everyone.') };
		const swiss = await renderForVisitor('CH', [forSwitzerland, forEveryone]);

		// As the text of the bar, not as one it leaves room for
		expect(swiss).toContain('>For Switzerland.<');
		expect(swiss).not.toContain('>For everyone.<');
		expect(await renderForVisitor('US', [forSwitzerland, forEveryone])).toContain('For everyone.');
		expect(await renderForVisitor(undefined, [forSwitzerland, forEveryone])).toContain('For everyone.');
		// With the one for everyone on top, the page needs no request to know what to show
		expect(await render(0, [forEveryone, forSwitzerland])).toContain('For everyone.');
	});

	it('shows the next one while the one above it is not running', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'], ...window };
		const forEveryone = { text: doc('For everyone.') };

		expect(await render(startsAt - 1, [forSwitzerland, forEveryone])).toContain('For everyone.');
		expect(await render(endsAt, [forSwitzerland, forEveryone])).toContain('For everyone.');
	});

	it('shows the one for every country until the country is known, so the page does not move for most visitors', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'] };
		const forEveryone = { text: doc('For everyone.') };

		expect(renderToStaticMarkup(fallbackOf(await renderPage(0, [forSwitzerland, forEveryone])))).toContain('For everyone.');
		expect(fallbackOf(await renderPage(0, [forSwitzerland]))).toBeUndefined();
	});

	it('leaves room for the others in each of them, so the page does not move when one replaces another', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'] };
		const forEveryone = { text: doc('For everyone.') };

		expect(renderToStaticMarkup(fallbackOf(await renderPage(0, [forSwitzerland, forEveryone])))).toContain(
			'data-room-for="For Switzerland."',
		);
		expect(await renderForVisitor('CH', [forSwitzerland, forEveryone])).toContain('data-room-for="For everyone."');
		expect(await renderForVisitor('US', [forSwitzerland, forEveryone])).toContain('data-room-for="For Switzerland."');
		expect(await render(0, forEveryone)).toContain('data-room-for=""');
	});

	it('shows a visitor the next one on a page that is older than the end of the one for their country', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'], ...window };
		const forEveryone = { text: doc('For everyone.') };
		const visit = (request: number) =>
			renderForVisitor('CH', [forSwitzerland, forEveryone], undefined, { page: endsAt - MINUTE, request });

		expect(await visit(endsAt - 1)).toContain('>For Switzerland.<');
		expect(await visit(endsAt)).toContain('>For everyone.<');
	});

	it('hides the one for every country before the first paint for visitors who closed the one for their country', async () => {
		const forSwitzerland = { text: doc('For Switzerland.'), countries: ['ch'] };
		const swissId = bannerId(await renderForVisitor('CH', forSwitzerland)) ?? '';
		const shown = fallbackOf(await renderPage(0, [forSwitzerland, { text: doc('For everyone.') }]));
		const everyoneId = bannerId(renderToStaticMarkup(shown)) ?? '';

		expect(swissId).not.toBe(everyoneId);
		expect(hidesBeforePaint(shown, 0, () => swissId)).toBe(true);
		expect(hidesBeforePaint(shown, 0, () => everyoneId)).toBe(true);
		expect(hidesBeforePaint(shown, 0, () => 'an-older-announcement')).toBe(false);
		expect(hidesBeforePaint(shown, 0, () => null)).toBe(false);
	});

	it('does not read the clock for dates below one that every country sees at any time', async () => {
		expect(await render(startsAt - 10 * MINUTE, [{ text: doc('For everyone.') }, window])).toContain('For everyone.');
		expect(mockCacheLife).not.toHaveBeenCalled();
	});

	it('lets a page expire at the end of one of several, when another one can come up', async () => {
		await render(endsAt - 10 * MINUTE, [window, {}]);

		expect(mockCacheLife).toHaveBeenCalledWith({ revalidate: 600, expire: 600 });
	});

	it('is not shown while switched off or when the layout cannot be read', async () => {
		expect(await render(0, { enabled: false })).toBe('');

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
		const page = await renderPage(startsAt, { ...window, dismissible: false });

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
		const second = scriptOf(await renderPage(startsAt, { end: '2027-01-31 22:59' }));

		expect(first?.props).toMatchObject({ 'data-storage-key': 'announcement-dismissed', 'data-ends-at': endsAt });
		expect(second?.props['data-id']).not.toBe(first?.props['data-id']);
		expect(second?.props.dangerouslySetInnerHTML).toEqual(first?.props.dangerouslySetInnerHTML);
	});

	it('needs no script when it can neither be closed nor end', async () => {
		expect(await render(0, { dismissible: false })).not.toContain('<script');
		expect(await render(0, { dismissible: false, end: window.end })).toContain('<script');
	});
});
