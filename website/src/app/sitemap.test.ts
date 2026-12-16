import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import type { Campaign, University, VolunteerOpportunity } from '@/generated/storyblok/types/109655/storyblok-components';
import { mainWebsiteLanguages, type WebsiteLanguage } from '@/lib/i18n/utils';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import {
	getCampaigns,
	getPublishedPageLinks,
	getUniversities,
	getVolunteerOpportunities,
} from '@/modules/storyblok-content/storyblok-content.cache';
import type { StoryblokPublishedLink } from '@/modules/storyblok-content/storyblok-content.types';
import { SDG_GOALS } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import sitemap, * as sitemapModule from './sitemap';

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({
	getPublishedPageLinks: jest.fn(),
	getCampaigns: jest.fn(),
	getUniversities: jest.fn(),
	getVolunteerOpportunities: jest.fn(),
}));
jest.mock('@/lib/utils/today', () => ({ getTodayMs: () => Promise.resolve(Date.parse('2026-12-10T12:00:00+01:00')) }));
jest.mock('next/server', () => ({ connection: () => Promise.resolve() }));
jest.mock('next-intl/server', () => ({
	getMessages: () =>
		Promise.resolve({ 'website-common': { metadata: { title: 'Social Income', description: 'Description' } } }),
}));

type Translations = Partial<Record<WebsiteLanguage, string | false>>;

// A translation is a slug when published and false when not. Storyblok lists them in its own order.
const page = (slug: string, translations: Translations = { fr: slug, it: slug, de: slug }): StoryblokPublishedLink => ({
	uuid: slug,
	slug,
	is_folder: false,
	published: true,
	alternates: Object.entries(translations).map(([lang, translatedSlug]) => ({
		lang,
		path: '',
		name: null,
		published: translatedSlug !== false,
		translated_slug: translatedSlug || slug,
	})),
});

const links: StoryblokPublishedLink[] = [
	page('pages/home'),
	page('pages/about', { de: 'pages/about', fr: false, it: false }),
	page('pages/journal/dad', { de: 'pages/journal/Länder', fr: false, it: false }),
	page('pages/journal/english-only', { de: false, fr: false, it: false }),
	page('pages/persons/jane'),
	// A name, not a test page
	page('pages/persons/testa-maria'),
	page('pages/campaigns/campaigns'),
	page('pages/campaigns/listed', { de: 'pages/campaigns/listed', fr: false, it: false }),
	page('pages/campaigns/unlisted'),
	{ uuid: 'folder', slug: 'pages/journal', is_folder: true, published: false },
	{ ...page('pages/draft'), published: false },
	...['true', 'false', 'right', 'wrong', 'test-raphi', 'transparencytest', 'portal', 'test-landing'].map((slug) =>
		page(`pages/${slug}`),
	),
	page('pages/programs/test-program'),
	// Real words that start with "test", not test pages
	page('pages/journal/testimonials', { de: 'pages/journal/testament', fr: false, it: false }),
	// Excluded in one language only
	page('pages/answer', { de: 'pages/test-antwort', fr: 'pages/reponse', it: 'pages/risposta' }),
	...['login', 'auth', 'dashboard', 'dashboard/contributions'].map((slug) => page(`pages/${slug}`)),
	...['open-role', 'closed-role', 'upcoming-role'].map((slug) =>
		page(`globals/volunteer-opportunities/${slug}`, { de: false, fr: false, it: false }),
	),
	...['described', 'undescribed'].map((slug) => page(`globals/universities/${slug}`, { de: false, fr: false, it: false })),
];

const university = (slug: string, description?: string) =>
	createStoryFixture<University>({
		slug,
		full_slug: `globals/universities/${slug}`,
		content: { name: slug, description, component: 'university', _uid: slug },
	});

const universities = [university('described', 'About it'), university('undescribed')];

const opening = (slug: string, content: Pick<VolunteerOpportunity, 'postingStart' | 'postingEnd'>) =>
	createStoryFixture<VolunteerOpportunity>({
		slug,
		full_slug: `globals/volunteer-opportunities/${slug}`,
		content: { title: slug, component: 'volunteerOpportunity', _uid: slug, ...content },
	});

const openings = [
	opening('open-role', { postingEnd: '2026-12-10 00:00' }),
	opening('closed-role', { postingEnd: '2026-12-09 00:00' }),
	opening('upcoming-role', { postingStart: '2026-12-11 00:00' }),
];

const campaign = (slug: string, content: Pick<Campaign, 'public' | 'approved'> & { portalSlug?: string }) =>
	createStoryFixture<Campaign>({
		slug,
		full_slug: `pages/campaigns/${slug}`,
		content: {
			portalSlug: slug,
			title: slug,
			description: 'Description',
			primaryImage: assetFixture,
			creatorName: 'Creator',
			quote: 'Quote',
			component: 'Campaign',
			_uid: slug,
			...content,
		},
	});

const campaigns = [
	campaign('listed', { public: true, approved: true }),
	campaign('private', { public: false, approved: true }),
	campaign('pending', { public: true, approved: false }),
	campaign('unflagged', {}),
	campaign('no-portal', { public: true, approved: true, portalSlug: ' ' }),
	campaign('test-campaign', { public: true, approved: true }),
];

const excludedPathTails = [
	...['true', 'false', 'right', 'wrong', 'test-raphi', 'transparencytest', 'portal', 'test-landing'],
	'programs/test-program',
	...['answer', 'test-antwort', 'reponse', 'risposta'],
	...['login', 'auth', 'dashboard', 'dashboard/contributions'],
	...['campaigns/private', 'campaigns/pending', 'campaigns/unflagged', 'campaigns/no-portal'],
	'campaigns/test-campaign',
	...['volunteering/openings/closed-role', 'volunteering/openings/upcoming-role'],
];

const url = (path: string) => `${WEBSITE_ORIGIN}${path}`;

const getSitemap = async () => {
	jest.mocked(getPublishedPageLinks).mockResolvedValue({ success: true, data: links });
	jest.mocked(getCampaigns).mockResolvedValue({
		success: true,
		data: campaigns,
	});
	jest.mocked(getVolunteerOpportunities).mockResolvedValue({ success: true, data: openings });
	jest.mocked(getUniversities).mockResolvedValue({ success: true, data: universities });

	return sitemap();
};

const getAlternates = (entry: Awaited<ReturnType<typeof sitemap>>[number]): Partial<Record<string, string>> =>
	entry.alternates?.languages ?? {};

// "/de/usd/about" → ['de', 'about']
const splitPath = (entryUrl: string): [WebsiteLanguage, string] => {
	const [, lang, , ...pathTail] = new URL(entryUrl).pathname.split('/');
	const language = mainWebsiteLanguages.find((candidate) => candidate === lang);
	if (!language) {
		throw new Error(`Unexpected language in ${entryUrl}`);
	}

	return [language, decodeURIComponent(pathTail.join('/'))];
};

describe('sitemap', () => {
	it('lists every loc once', async () => {
		const locs = (await getSitemap()).map((entry) => entry.url);

		expect(new Set(locs).size).toBe(locs.length);
	});

	it('lists a URL per published language, on the canonical currency', async () => {
		const locs = (await getSitemap()).map((entry) => entry.url);

		expect(locs).toEqual(
			[
				...['/en/usd', '/de/usd', '/fr/usd', '/it/usd'],
				...['/en/usd/about', '/de/usd/about'],
				...['/en/usd/campaigns', '/de/usd/campaigns', '/fr/usd/campaigns', '/it/usd/campaigns'],
				...['/en/usd/campaigns/listed', '/de/usd/campaigns/listed'],
				...['/en/usd/journal', '/de/usd/journal', '/fr/usd/journal', '/it/usd/journal'],
				'/en/usd/journal/dad',
				'/en/usd/journal/english-only',
				'/de/usd/journal/L%C3%A4nder',
				...['/de/usd/journal/testament', '/en/usd/journal/testimonials'],
				...['/en/usd/open-research/country-eligibility', '/de/usd/open-research/country-eligibility'],
				...['/fr/usd/open-research/country-eligibility', '/it/usd/open-research/country-eligibility'],
				...['/en/usd/person/jane', '/de/usd/person/jane', '/fr/usd/person/jane', '/it/usd/person/jane'],
				...['/en/usd/person/testa-maria', '/de/usd/person/testa-maria'],
				...['/fr/usd/person/testa-maria', '/it/usd/person/testa-maria'],
				...['sdg', ...SDG_GOALS.map((goal) => `sdg/sdg${goal}`)]
					.sort((left, right) => left.localeCompare(right))
					.flatMap((pathTail) => ['en', 'de', 'fr', 'it'].map((lang) => `/${lang}/usd/${pathTail}`)),
				// Only a university with a description has a page
				'/en/usd/universities/described',
				'/en/usd/volunteering/openings/open-role',
			].map(url),
		);
	});

	it('lists the journal once per language when its overview story is published', async () => {
		links.push(page('pages/journal/journal'));
		const locs = (await getSitemap()).map((entry) => entry.url);
		links.pop();

		expect(locs.filter((loc) => loc.endsWith('/journal'))).toEqual(
			['/en/usd/journal', '/de/usd/journal', '/fr/usd/journal', '/it/usd/journal'].map(url),
		);
		expect(locs.filter((loc) => loc.includes('/journal/journal'))).toEqual([]);
	});

	it('gives every entry a reciprocal alternate set with x-default and the entry itself', async () => {
		const entries = await getSitemap();
		const alternatesByLoc = new Map(entries.map((entry) => [entry.url, getAlternates(entry)]));

		for (const [loc, alternates] of alternatesByLoc) {
			const [lang] = splitPath(loc);

			expect(alternates[lang]).toBe(loc);
			expect(alternates['x-default']).toBe(alternates.en);
			for (const alternateUrl of Object.values(alternates)) {
				expect(alternatesByLoc.get(String(alternateUrl))).toEqual(alternates);
			}
		}
	});

	it('names neither the URL nor the alternate of an unpublished translation', async () => {
		const entries = await getSitemap();
		const locs = entries.map((entry) => entry.url);
		const about = entries.find((entry) => entry.url === url('/en/usd/about'));
		const dad = entries.find((entry) => entry.url === url('/en/usd/journal/dad'));

		expect(locs).not.toContain(url('/fr/usd/about'));
		expect(locs).not.toContain(url('/it/usd/about'));
		expect(about && getAlternates(about)).toEqual({
			en: url('/en/usd/about'),
			de: url('/de/usd/about'),
			'x-default': url('/en/usd/about'),
		});
		expect(locs).not.toContain(url('/de/usd/journal/dad'));
		expect(dad && getAlternates(dad)).toEqual({
			en: url('/en/usd/journal/dad'),
			de: url('/de/usd/journal/L%C3%A4nder'),
			'x-default': url('/en/usd/journal/dad'),
		});
	});

	it('leaves out drafts, folders and unlisted campaigns', async () => {
		const locs = (await getSitemap()).map((entry) => entry.url);

		expect(locs).not.toContain(url('/en/usd/draft'));
		expect(locs).not.toContain(url('/en/usd/campaigns/unlisted'));
	});

	it('matches the canonical and hreflang tags in the head of every listed page', async () => {
		for (const entry of await getSitemap()) {
			const { alternates } = await getPageMetadata(...splitPath(entry.url), {});
			const resolve = (path: unknown) => new URL(String(path), WEBSITE_ORIGIN).href;

			expect(resolve(alternates?.canonical)).toBe(entry.url);
			expect(Object.fromEntries(Object.entries(alternates?.languages ?? {}).map(([k, v]) => [k, resolve(v)]))).toEqual(
				getAlternates(entry),
			);
		}
	});

	it('lists no excluded slug, sign-in route or non-public campaign, as URL or alternate', async () => {
		const entries = await getSitemap();
		const listedUrls = entries.flatMap((entry) => [entry.url, ...Object.values(getAlternates(entry)).map(String)]);
		const listedPathTails = new Set(listedUrls.map((listedUrl) => splitPath(listedUrl)[1]));

		for (const pathTail of excludedPathTails) {
			expect(listedPathTails).not.toContain(pathTail);
		}
	});

	it('still lists every person page in every language', async () => {
		const locs = (await getSitemap()).map((entry) => entry.url);

		for (const person of ['jane', 'testa-maria']) {
			for (const lang of mainWebsiteLanguages) {
				expect(locs).toContain(url(`/${lang}/usd/person/${person}`));
			}
		}
	});

	it('sets neither changefreq nor priority', async () => {
		for (const entry of await getSitemap()) {
			expect(entry).not.toHaveProperty('changeFrequency');
			expect(entry).not.toHaveProperty('priority');
		}
	});

	it('stays a single sitemap.xml, not a sitemap index', () => {
		expect(sitemapModule).not.toHaveProperty('generateSitemaps');
	});

	it('lists the pages but no opening when the openings cannot be loaded', async () => {
		await getSitemap();
		jest.mocked(getVolunteerOpportunities).mockResolvedValue({ success: false, error: 'Failed' });
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		const locs = (await sitemap()).map((entry) => entry.url);

		expect(locs).toContain(url('/en/usd/about'));
		expect(locs.filter((loc) => loc.includes('/volunteering/openings/'))).toEqual([]);
	});

	it('is empty when the links cannot be loaded', async () => {
		jest.mocked(getPublishedPageLinks).mockResolvedValue({ success: false, error: 'Failed' });
		jest.spyOn(console, 'error').mockImplementation(() => undefined);

		expect(await sitemap()).toEqual([]);
	});
});
