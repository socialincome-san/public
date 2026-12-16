import {
	STORYBLOK_CAMPAIGN_GLOBALS_PATH,
	STORYBLOK_FAQ_FOLDER,
	STORYBLOK_LAYOUT_PATH,
	getCampaignsOverviewStoryPath,
	getCircleSlugFromStoryblokSlug,
	getCirclesOverviewStoryPath,
	getCountriesOverviewStoryPath,
	getCountryStoryPath,
	getFocusStoryPath,
	getFocusesOverviewStoryPath,
	getFolderOverviewStoryPath,
	getHomeStoryPath,
	getJournalArticleStoryPath,
	getJournalOverviewStoryPath,
	getJournalTagStoryPath,
	getJournalTagWebsitePathTail,
	getLocalPartnerStoryPath,
	getLocalPartnersOverviewStoryPath,
	getPageStoryPath,
	getParentFolderOverviewStoryPath,
	getPersonStoryPath,
	getProgramStoryPath,
	getProgramsOverviewStoryPath,
	getPublishedWebsitePathTails,
	getUniversitySlugFromStoryblokSlug,
	getUniversityStoryPath,
	getVolunteerOpportunitySlugFromStoryblokSlug,
	getVolunteerOpportunityStoryPath,
	getWebsitePathTailFromStoryblokSlug,
	getWebsiteRelativePathFromStoryblokSlug,
	isAllowedStoryblokPreviewSlug,
	isContentPageStoryblokSlug,
	isFolderOverviewStoryblokSlug,
	normalizeStoryblokSlug,
} from './storyblok-paths';

describe('storyblok-paths', () => {
	it('reads the circle slug from a circle story slug', () => {
		expect(getCircleSlugFromStoryblokSlug('pages/circle/operation')).toBe('operation');
		expect(getCircleSlugFromStoryblokSlug(getCirclesOverviewStoryPath())).toBeUndefined();
		expect(getCircleSlugFromStoryblokSlug('pages/about')).toBeUndefined();
	});

	it('gives volunteer openings, which are kept with the globals, a page below the openings overview', () => {
		const storyPath = getVolunteerOpportunityStoryPath('frontend-engineer');

		expect(storyPath).toBe('globals/volunteer-opportunities/frontend-engineer');
		expect(getWebsitePathTailFromStoryblokSlug(storyPath)).toBe('volunteering/openings/frontend-engineer');
		expect(getWebsitePathTailFromStoryblokSlug('pages/volunteering/openings')).toBe('volunteering/openings');
		expect(isAllowedStoryblokPreviewSlug(storyPath)).toBe(true);
		expect(isAllowedStoryblokPreviewSlug('globals/faqs/how-it-works')).toBe(false);
		expect(
			getPublishedWebsitePathTails([
				{ slug: storyPath, is_folder: false, published: true },
				{ slug: 'globals/faqs/how-it-works', is_folder: false, published: true },
			]),
		).toEqual(new Set(['volunteering/openings/frontend-engineer']));
	});

	it('gives universities, which are kept with the globals, a page below the universities overview', () => {
		const storyPath = getUniversityStoryPath('eth-zurich');

		expect(storyPath).toBe('globals/universities/eth-zurich');
		expect(getUniversitySlugFromStoryblokSlug(storyPath)).toBe('eth-zurich');
		expect(getUniversitySlugFromStoryblokSlug('de/globals/universities/eth-zurich')).toBe('eth-zurich');
		expect(getUniversitySlugFromStoryblokSlug('globals/universities/archive/')).toBeUndefined();
		expect(getUniversitySlugFromStoryblokSlug('globals/universities/preview')).toBeUndefined();
		expect(getWebsitePathTailFromStoryblokSlug(storyPath)).toBe('universities/eth-zurich');
		expect(
			getPublishedWebsitePathTails([
				{ slug: storyPath, is_folder: false, published: true },
				{ slug: 'pages/universities', is_folder: false, published: true },
				// The university route answers one level below the overview
				{ slug: 'pages/universities/eth-zurich', is_folder: false, published: true },
			]),
		).toEqual(new Set(['universities/eth-zurich', 'universities']));
	});

	it('gives a volunteer opening in a subfolder no page', () => {
		const archived = 'globals/volunteer-opportunities/archive/old-role';

		expect(getVolunteerOpportunitySlugFromStoryblokSlug(archived)).toBeUndefined();
		expect(getVolunteerOpportunitySlugFromStoryblokSlug('globals/volunteer-opportunities/archive/')).toBeUndefined();
		expect(getVolunteerOpportunitySlugFromStoryblokSlug('de/globals/volunteer-opportunities/old-role')).toBe('old-role');
		expect(isAllowedStoryblokPreviewSlug(archived)).toBe(false);
		expect(getPublishedWebsitePathTails([{ slug: archived, is_folder: false, published: true }])).toEqual(new Set());
	});

	it('gives the start page of an openings subfolder and an opening called "preview" no page', () => {
		const pageless = ['globals/volunteer-opportunities/archive/', 'globals/volunteer-opportunities/preview'];

		for (const slug of pageless) {
			expect(isAllowedStoryblokPreviewSlug(slug)).toBe(false);
		}
		expect(getPublishedWebsitePathTails(pageless.map((slug) => ({ slug, is_folder: false, published: true })))).toEqual(
			new Set(),
		);
	});

	it('gives a page saved one level below the openings overview no page, as the openings route answers there', () => {
		const shadowed = ['pages/volunteering/openings/team-day', 'pages/volunteering/openings/archive/archive'];
		const shown = ['pages/volunteering/openings', 'pages/volunteering/openings/openings', 'pages/volunteering/faq'];

		for (const slug of shadowed) {
			expect(isAllowedStoryblokPreviewSlug(slug)).toBe(false);
			expect(isContentPageStoryblokSlug(slug)).toBe(false);
		}
		expect(
			getPublishedWebsitePathTails([...shadowed, ...shown].map((slug) => ({ slug, is_folder: false, published: true }))),
		).toEqual(new Set(['volunteering/openings', 'volunteering/faq']));
	});

	it('builds page story paths at the space root', () => {
		expect(getPageStoryPath('about')).toBe('pages/about');
		expect(getHomeStoryPath()).toBe('pages/home');
		expect(STORYBLOK_LAYOUT_PATH).toBe('globals/layout');
	});

	it('builds program story paths under pages/programs', () => {
		expect(getProgramsOverviewStoryPath()).toBe('pages/programs/programs');
		expect(getProgramStoryPath('winter-2024')).toBe('pages/programs/winter-2024');
	});

	it('builds focus story paths under pages/focuses', () => {
		expect(getFocusesOverviewStoryPath()).toBe('pages/focuses/focuses');
		expect(getFocusStoryPath('poverty')).toBe('pages/focuses/poverty');
	});

	it('builds campaign overview story path under pages/campaigns', () => {
		expect(getCampaignsOverviewStoryPath()).toBe('pages/campaigns/campaigns');
	});

	it('uses globals/faqs for faq stories', () => {
		expect(STORYBLOK_FAQ_FOLDER).toBe('globals/faqs');
	});

	it('uses globals/campaign-globals for campaign globals', () => {
		expect(STORYBLOK_CAMPAIGN_GLOBALS_PATH).toBe('globals/campaign-globals');
	});

	it('builds country story paths under pages/countries', () => {
		expect(getCountriesOverviewStoryPath()).toBe('pages/countries/countries');
		expect(getCountryStoryPath('sierra-leone')).toBe('pages/countries/sierra-leone');
	});

	it('builds local partner story paths under pages/local-partners', () => {
		expect(getLocalPartnersOverviewStoryPath()).toBe('pages/local-partners/local-partners');
		expect(getLocalPartnerStoryPath('acme-ngo')).toBe('pages/local-partners/acme-ngo');
	});

	it('builds person story paths under pages/persons', () => {
		expect(getPersonStoryPath('jane-doe')).toBe('pages/persons/jane-doe');
	});

	it('builds journal article story paths under pages/journal', () => {
		expect(getJournalArticleStoryPath('my-article')).toBe('pages/journal/my-article');
	});

	it('serves the journal overview story at the journal path', () => {
		expect(getJournalOverviewStoryPath()).toBe('pages/journal/journal');
		for (const slug of ['pages/journal/journal', 'pages/journal', 'journal', 'de/pages/journal/journal']) {
			expect(normalizeStoryblokSlug(slug)).toBe('pages/journal/journal');
			expect(getWebsitePathTailFromStoryblokSlug(slug)).toBe('journal');
		}
		expect(getWebsitePathTailFromStoryblokSlug('pages/journal/journal-of-a-year')).toBe('journal/journal-of-a-year');
	});

	it('builds journal tag story paths under globals/journal/tags', () => {
		expect(getJournalTagStoryPath('design')).toBe('globals/journal/tags/design');
		expect(getJournalTagWebsitePathTail('design')).toBe('journal/tag/design');
	});

	it('normalizes preview slugs', () => {
		expect(normalizeStoryblokSlug('pages/programs/foo')).toBe('pages/programs/foo');
		expect(normalizeStoryblokSlug('faq/donations')).toBe('pages/faq/donations');
		expect(normalizeStoryblokSlug('person/jane-doe')).toBe('pages/persons/jane-doe');
		expect(normalizeStoryblokSlug('persons/jane-doe')).toBe('pages/persons/jane-doe');
		expect(normalizeStoryblokSlug('pages/persons/jane-doe')).toBe('pages/persons/jane-doe');
		expect(normalizeStoryblokSlug('journal/my-article')).toBe('pages/journal/my-article');
		expect(normalizeStoryblokSlug('journal/tag/design')).toBe('globals/journal/tags/design');
		expect(normalizeStoryblokSlug('tag/design')).toBe('globals/journal/tags/design');
		expect(normalizeStoryblokSlug('tags/design')).toBe('globals/journal/tags/design');
		expect(normalizeStoryblokSlug('article-type/essay')).toBe('globals/journal/article-types/essay');
	});

	it('treats a folder start page as the page at the folder path', () => {
		expect(normalizeStoryblokSlug('pages/policies/')).toBe('pages/policies');
		expect(getWebsitePathTailFromStoryblokSlug('pages/policies/')).toBe('policies');
		expect(getWebsitePathTailFromStoryblokSlug('pages/policies/do-no-harm')).toBe('policies/do-no-harm');
	});

	it('allows preview only for pages and layout, not journal reference entries', () => {
		expect(isAllowedStoryblokPreviewSlug('pages/journal/my-article')).toBe(true);
		expect(isAllowedStoryblokPreviewSlug('globals/layout')).toBe(true);
		expect(isAllowedStoryblokPreviewSlug('person/jane-doe')).toBe(true);
		expect(isAllowedStoryblokPreviewSlug('pages/persons/jane-doe')).toBe(true);
		expect(isAllowedStoryblokPreviewSlug('globals/journal/tags/design')).toBe(false);
		expect(isAllowedStoryblokPreviewSlug('tag/design')).toBe(false);
		expect(isAllowedStoryblokPreviewSlug('globals/journal/article-types/essay')).toBe(false);
	});

	it('maps storyblok slugs to public URL path tails', () => {
		expect(getWebsitePathTailFromStoryblokSlug('pages/programs/foo')).toBe('programs/foo');
		expect(getWebsitePathTailFromStoryblokSlug('pages/programs/programs')).toBe('programs');
		expect(getWebsitePathTailFromStoryblokSlug('pages/local-partners/acme-ngo')).toBe('local-partners/acme-ngo');
		expect(getWebsitePathTailFromStoryblokSlug('pages/local-partners/local-partners')).toBe('local-partners');
		expect(getWebsitePathTailFromStoryblokSlug('pages/focuses/poverty')).toBe('focuses/poverty');
		expect(getWebsitePathTailFromStoryblokSlug('pages/focuses/focuses')).toBe('focuses');
		expect(getWebsitePathTailFromStoryblokSlug('pages/circle/circle')).toBe('circle');
		expect(getWebsitePathTailFromStoryblokSlug('pages/circle/communication')).toBe('circle/communication');
		expect(getWebsitePathTailFromStoryblokSlug('pages/countries/sierra-leone')).toBe('countries/sierra-leone');
		expect(getWebsitePathTailFromStoryblokSlug('pages/countries/countries')).toBe('countries');
		expect(getWebsitePathTailFromStoryblokSlug('pages/campaigns/campaigns')).toBe('campaigns');
		expect(getWebsitePathTailFromStoryblokSlug('pages/campaigns/summer')).toBe('campaigns/summer');
		expect(getWebsitePathTailFromStoryblokSlug('pages/persons/jane-doe')).toBe('person/jane-doe');
		expect(getWebsitePathTailFromStoryblokSlug('person/jane-doe')).toBe('person/jane-doe');
		expect(getWebsitePathTailFromStoryblokSlug('pages/journal/my-article')).toBe('journal/my-article');
		expect(getWebsitePathTailFromStoryblokSlug('journal/my-article')).toBe('journal/my-article');
		expect(getWebsitePathTailFromStoryblokSlug('globals/journal/tags/design')).toBe('journal/tag/design');
	});

	it('gives a folder overview story the URL of its folder', () => {
		expect(getFolderOverviewStoryPath('pages/get-involved')).toBe('pages/get-involved/get-involved');
		expect(isFolderOverviewStoryblokSlug('pages/get-involved/individuals/individuals')).toBe(true);
		expect(isFolderOverviewStoryblokSlug('de/pages/get-involved/get-involved')).toBe(true);
		expect(isFolderOverviewStoryblokSlug('pages/get-involved/individuals/donate')).toBe(false);
		expect(isFolderOverviewStoryblokSlug('pages/pages')).toBe(false);
		expect(getWebsitePathTailFromStoryblokSlug('pages/get-involved/get-involved')).toBe('get-involved');
		expect(getWebsitePathTailFromStoryblokSlug('pages/get-involved/individuals/individuals')).toBe(
			'get-involved/individuals',
		);
		expect(getParentFolderOverviewStoryPath('pages/get-involved/individuals/individuals')).toBe(
			'pages/get-involved/get-involved',
		);
	});

	it('builds relative paths for revalidation', () => {
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/about')).toBe('/about');
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/home')).toBe('/');
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/programs/foo')).toBe('/programs/foo');
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/programs/programs')).toBe('/programs');
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/persons/jane-doe')).toBe('/person/jane-doe');
		expect(getWebsiteRelativePathFromStoryblokSlug('pages/journal/my-article')).toBe('/journal/my-article');
	});
});
