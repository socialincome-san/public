import { getWebsiteBasePath, mainWebsiteLanguages, type WebsiteCurrency } from '@/lib/i18n/utils';

export const STORYBLOK_PAGES_FOLDER = 'pages';

const STORYBLOK_GLOBALS_FOLDER = 'globals';

const STORYBLOK_HOME_PAGE_SLUG = 'home';

export const STORYBLOK_LAYOUT_PATH = `${STORYBLOK_GLOBALS_FOLDER}/layout`;

export const STORYBLOK_CAMPAIGN_GLOBALS_PATH = `${STORYBLOK_GLOBALS_FOLDER}/campaign-globals`;

export const STORYBLOK_COMMUNITY_GLOBALS_PATH = `${STORYBLOK_GLOBALS_FOLDER}/community`;

const pagesPrefix = `${STORYBLOK_PAGES_FOLDER}/`;

// No story has this slug, so the content page route prerenders it as the not-found page with status 404.
// The proxy rewrites missing pages to it.
export const WEBSITE_NOT_FOUND_SLUG = '__not-found__';

export const getPageStoryPath = (pageSlug: string) => `${pagesPrefix}${pageSlug}`;

/**
 * A folder's overview page is the story named like the folder, such as pages/get-involved/get-involved,
 * and has the folder's URL (get-involved).
 */
export const getFolderOverviewStoryPath = (folderPath: string) => `${folderPath}/${folderPath.split('/').at(-1)}`;

const getParentPath = (path: string) => path.split('/').slice(0, -1).join('/');

export const isFolderOverviewStoryblokSlug = (storyblokSlug: string) => {
	const slug = normalizeStoryblokSlug(storyblokSlug);
	const parentPath = getParentPath(slug);

	return parentPath.startsWith(pagesPrefix) && getFolderOverviewStoryPath(parentPath) === slug;
};

/** The overview of the folder above a folder overview: pages/a/b/b → pages/a/a. */
export const getParentFolderOverviewStoryPath = (folderOverviewSlug: string) =>
	getFolderOverviewStoryPath(getParentPath(getParentPath(normalizeStoryblokSlug(folderOverviewSlug))));

export const getHomeStoryPath = () => getPageStoryPath(STORYBLOK_HOME_PAGE_SLUG);

export const STORYBLOK_PROGRAMS_FOLDER = `${STORYBLOK_PAGES_FOLDER}/programs`;

const STORYBLOK_PROGRAMS_OVERVIEW_SLUG = 'programs';

export const getProgramsOverviewStoryPath = () => `${STORYBLOK_PROGRAMS_FOLDER}/${STORYBLOK_PROGRAMS_OVERVIEW_SLUG}`;

export const getProgramStoryPath = (programSlug: string) => `${STORYBLOK_PROGRAMS_FOLDER}/${programSlug}`;

export const STORYBLOK_LOCAL_PARTNERS_FOLDER = `${STORYBLOK_PAGES_FOLDER}/local-partners`;

const STORYBLOK_LOCAL_PARTNERS_OVERVIEW_SLUG = 'local-partners';

export const getLocalPartnersOverviewStoryPath = () =>
	`${STORYBLOK_LOCAL_PARTNERS_FOLDER}/${STORYBLOK_LOCAL_PARTNERS_OVERVIEW_SLUG}`;

export const getLocalPartnerStoryPath = (localPartnerSlug: string) =>
	`${STORYBLOK_LOCAL_PARTNERS_FOLDER}/${localPartnerSlug}`;

export const STORYBLOK_FOCUSES_FOLDER = `${STORYBLOK_PAGES_FOLDER}/focuses`;

const STORYBLOK_FOCUSES_OVERVIEW_SLUG = 'focuses';

export const getFocusesOverviewStoryPath = () => `${STORYBLOK_FOCUSES_FOLDER}/${STORYBLOK_FOCUSES_OVERVIEW_SLUG}`;

export const getFocusStoryPath = (focusSlug: string) => `${STORYBLOK_FOCUSES_FOLDER}/${focusSlug}`;

export const STORYBLOK_COUNTRIES_FOLDER = `${STORYBLOK_PAGES_FOLDER}/countries`;

const STORYBLOK_COUNTRIES_OVERVIEW_SLUG = 'countries';

export const getCountriesOverviewStoryPath = () => `${STORYBLOK_COUNTRIES_FOLDER}/${STORYBLOK_COUNTRIES_OVERVIEW_SLUG}`;

export const getCountryStoryPath = (countrySlug: string) => `${STORYBLOK_COUNTRIES_FOLDER}/${countrySlug}`;

export const STORYBLOK_CAMPAIGNS_FOLDER = `${STORYBLOK_PAGES_FOLDER}/campaigns`;

const STORYBLOK_CAMPAIGNS_OVERVIEW_SLUG = 'campaigns';

export const getCampaignsOverviewStoryPath = () => `${STORYBLOK_CAMPAIGNS_FOLDER}/${STORYBLOK_CAMPAIGNS_OVERVIEW_SLUG}`;

export const getCampaignStoryPath = (campaignSlug: string) => `${STORYBLOK_CAMPAIGNS_FOLDER}/${campaignSlug}`;

const STORYBLOK_CIRCLES_FOLDER = `${STORYBLOK_PAGES_FOLDER}/circle`;

export const WEBSITE_CIRCLE_PATH_SEGMENT = 'circle';
// Where the project grid sits on the circles overview
export const WEBSITE_PROJECTS_ANCHOR = 'projects';

export const getCirclesOverviewStoryPath = () => `${STORYBLOK_CIRCLES_FOLDER}/${WEBSITE_CIRCLE_PATH_SEGMENT}`;

export const getCircleStoryPath = (circleSlug: string) => `${STORYBLOK_CIRCLES_FOLDER}/${circleSlug}`;

export const STORYBLOK_FAQ_FOLDER = `${STORYBLOK_GLOBALS_FOLDER}/faqs`;

// Openings are kept with the globals, but each one has a page below the openings overview (pages/volunteering/openings)
export const STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER = `${STORYBLOK_GLOBALS_FOLDER}/volunteer-opportunities`;

// Every path one level below belongs to an opening, so a page saved in pages/volunteering/openings is never shown
export const WEBSITE_VOLUNTEER_OPENINGS_PATH = 'volunteering/openings';

// The preview route of an overview has this path, so a story with this slug could not be reached
const PREVIEW_ROUTE_SEGMENT = 'preview';

const volunteerOpportunitiesPrefix = `${STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER}/`;

export const getVolunteerOpportunityStoryPath = (opportunitySlug: string) =>
	`${volunteerOpportunitiesPrefix}${opportunitySlug}`;

// Only stories directly in the folder have a page: one in a subfolder, e.g. an archive, has none. The start page of
// a subfolder ends with a slash, which normalizing would drop.
const getFolderChildSlug = (folderPrefix: string, storyblokSlug: string): string | undefined => {
	if (storyblokSlug.endsWith('/')) {
		return undefined;
	}
	const slug = normalizeStoryblokSlug(storyblokSlug);
	const childSlug = slug.startsWith(folderPrefix) ? slug.slice(folderPrefix.length) : '';

	return childSlug && !childSlug.includes('/') && childSlug !== PREVIEW_ROUTE_SEGMENT ? childSlug : undefined;
};

export const getVolunteerOpportunitySlugFromStoryblokSlug = (storyblokSlug: string): string | undefined =>
	getFolderChildSlug(volunteerOpportunitiesPrefix, storyblokSlug);

// Universities are kept with the globals, and each one has a page below the universities overview (pages/universities)
export const STORYBLOK_UNIVERSITIES_FOLDER = `${STORYBLOK_GLOBALS_FOLDER}/universities`;

export const WEBSITE_UNIVERSITIES_PATH = 'universities';

const universitiesPrefix = `${STORYBLOK_UNIVERSITIES_FOLDER}/`;

export const getUniversityStoryPath = (universitySlug: string) => `${universitiesPrefix}${universitySlug}`;

export const getUniversitySlugFromStoryblokSlug = (storyblokSlug: string): string | undefined =>
	getFolderChildSlug(universitiesPrefix, storyblokSlug);

const STORYBLOK_PERSONS_FOLDER = `${STORYBLOK_PAGES_FOLDER}/persons`;

export const WEBSITE_PERSON_PATH_SEGMENT = 'person';

export const WEBSITE_PEOPLE_PATH_SEGMENT = 'people';

export const getPersonStoryPath = (personSlug: string) => `${STORYBLOK_PERSONS_FOLDER}/${personSlug}`;

const STORYBLOK_JOURNAL_FOLDER = `${STORYBLOK_PAGES_FOLDER}/journal`;

export const WEBSITE_JOURNAL_PATH_SEGMENT = 'journal';

const STORYBLOK_GLOBALS_JOURNAL_FOLDER = `${STORYBLOK_GLOBALS_FOLDER}/journal`;

const STORYBLOK_JOURNAL_TAGS_FOLDER = `${STORYBLOK_GLOBALS_JOURNAL_FOLDER}/tags`;

const STORYBLOK_JOURNAL_ARTICLE_TYPES_FOLDER = `${STORYBLOK_GLOBALS_JOURNAL_FOLDER}/article-types`;

export const getJournalOverviewStoryPath = () => `${STORYBLOK_JOURNAL_FOLDER}/${WEBSITE_JOURNAL_PATH_SEGMENT}`;

export const getJournalArticleStoryPath = (articleSlug: string) => `${STORYBLOK_JOURNAL_FOLDER}/${articleSlug}`;

export const getJournalTagStoryPath = (tagSlug: string) => `${STORYBLOK_JOURNAL_TAGS_FOLDER}/${tagSlug}`;

export const getJournalArticleTypeStoryPath = (articleTypeSlug: string) =>
	`${STORYBLOK_JOURNAL_ARTICLE_TYPES_FOLDER}/${articleTypeSlug}`;

export const getJournalTagWebsitePathTail = (tagSlug: string) => `${WEBSITE_JOURNAL_PATH_SEGMENT}/tag/${tagSlug}`;

const isJournalGlobalsReferenceSlug = (slug: string) =>
	slug.startsWith(`${STORYBLOK_JOURNAL_TAGS_FOLDER}/`) || slug.startsWith(`${STORYBLOK_JOURNAL_ARTICLE_TYPES_FOLDER}/`);

const stripStoryblokLanguagePrefix = (slug: string) => {
	for (const lang of mainWebsiteLanguages) {
		const langPrefix = `${lang}/`;
		if (slug.startsWith(langPrefix)) {
			return slug.slice(langPrefix.length);
		}
	}

	return slug;
};

/**
 * Normalizes slugs from Storyblok preview URLs or legacy paths to current space paths.
 */
export const normalizeStoryblokSlug = (rawSlug: string): string => {
	// A folder's start page has a trailing slash in its full_slug, e.g. pages/policies/
	let slug = rawSlug.trim().replace(/\/+$/, '');

	slug = stripStoryblokLanguagePrefix(slug);

	if (slug === STORYBLOK_PROGRAMS_OVERVIEW_SLUG || slug === STORYBLOK_PROGRAMS_FOLDER) {
		return getProgramsOverviewStoryPath();
	}

	if (slug === STORYBLOK_LOCAL_PARTNERS_OVERVIEW_SLUG || slug === STORYBLOK_LOCAL_PARTNERS_FOLDER) {
		return getLocalPartnersOverviewStoryPath();
	}

	if (slug === STORYBLOK_FOCUSES_OVERVIEW_SLUG || slug === STORYBLOK_FOCUSES_FOLDER) {
		return getFocusesOverviewStoryPath();
	}

	if (slug === STORYBLOK_COUNTRIES_OVERVIEW_SLUG || slug === STORYBLOK_COUNTRIES_FOLDER) {
		return getCountriesOverviewStoryPath();
	}

	if (slug === STORYBLOK_CAMPAIGNS_OVERVIEW_SLUG || slug === STORYBLOK_CAMPAIGNS_FOLDER) {
		return getCampaignsOverviewStoryPath();
	}

	if (slug === WEBSITE_JOURNAL_PATH_SEGMENT || slug === STORYBLOK_JOURNAL_FOLDER) {
		return getJournalOverviewStoryPath();
	}

	if (slug.startsWith('programs/') && !slug.startsWith(`${STORYBLOK_PROGRAMS_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('local-partners/') && !slug.startsWith(`${STORYBLOK_LOCAL_PARTNERS_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('focuses/') && !slug.startsWith(`${STORYBLOK_FOCUSES_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('countries/') && !slug.startsWith(`${STORYBLOK_COUNTRIES_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('campaigns/') && !slug.startsWith(`${STORYBLOK_CAMPAIGNS_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('faq/') && !slug.startsWith(`${STORYBLOK_FAQ_FOLDER}/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('partnerships/') && !slug.startsWith(`${STORYBLOK_PAGES_FOLDER}/partnerships/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('documents/') && !slug.startsWith(`${STORYBLOK_PAGES_FOLDER}/documents/`)) {
		return `${STORYBLOK_PAGES_FOLDER}/${slug}`;
	}

	if (slug.startsWith('person/') && !slug.startsWith(`${STORYBLOK_PERSONS_FOLDER}/`)) {
		return getPersonStoryPath(slug.slice('person/'.length));
	}

	if (slug.startsWith('persons/') && !slug.startsWith(`${STORYBLOK_PERSONS_FOLDER}/`)) {
		return getPersonStoryPath(slug.slice('persons/'.length));
	}

	if (slug.startsWith('journal/tag/')) {
		return getJournalTagStoryPath(slug.slice('journal/tag/'.length));
	}

	if (slug.startsWith('tag/') && !slug.startsWith(`${STORYBLOK_JOURNAL_TAGS_FOLDER}/`)) {
		return getJournalTagStoryPath(slug.slice('tag/'.length));
	}

	if (slug.startsWith('tags/') && !slug.startsWith(`${STORYBLOK_JOURNAL_TAGS_FOLDER}/`)) {
		return getJournalTagStoryPath(slug.slice('tags/'.length));
	}

	if (slug.startsWith('article-type/') && !slug.startsWith(`${STORYBLOK_JOURNAL_ARTICLE_TYPES_FOLDER}/`)) {
		return getJournalArticleTypeStoryPath(slug.slice('article-type/'.length));
	}

	if (slug.startsWith('article-types/') && !slug.startsWith(`${STORYBLOK_JOURNAL_ARTICLE_TYPES_FOLDER}/`)) {
		return getJournalArticleTypeStoryPath(slug.slice('article-types/'.length));
	}

	if (slug.startsWith(`${WEBSITE_JOURNAL_PATH_SEGMENT}/`) && !slug.startsWith(`${STORYBLOK_JOURNAL_FOLDER}/`)) {
		const journalTail = slug.slice(`${WEBSITE_JOURNAL_PATH_SEGMENT}/`.length);

		if (journalTail.startsWith('tag/')) {
			return getJournalTagStoryPath(journalTail.slice('tag/'.length));
		}

		return getJournalArticleStoryPath(journalTail);
	}

	return slug;
};

/**
 * Maps a Storyblok `full_slug` to the URL segment after `/{lang}/{currency}/`.
 * `pages/about` → `about`; `pages/programs/foo` → `programs/foo`.
 */
export const getWebsitePathTailFromStoryblokSlug = (storyblokSlug: string): string => {
	const slug = normalizeStoryblokSlug(storyblokSlug);

	if (slug === getHomeStoryPath()) {
		return '';
	}

	if (slug === getProgramsOverviewStoryPath()) {
		return 'programs';
	}

	if (slug === getLocalPartnersOverviewStoryPath()) {
		return 'local-partners';
	}

	if (slug === getFocusesOverviewStoryPath()) {
		return 'focuses';
	}

	if (slug === getCountriesOverviewStoryPath()) {
		return 'countries';
	}

	if (slug === getCampaignsOverviewStoryPath()) {
		return 'campaigns';
	}

	if (slug === getCirclesOverviewStoryPath()) {
		return WEBSITE_CIRCLE_PATH_SEGMENT;
	}

	if (slug.startsWith(`${STORYBLOK_PERSONS_FOLDER}/`)) {
		return `${WEBSITE_PERSON_PATH_SEGMENT}/${slug.slice(STORYBLOK_PERSONS_FOLDER.length + 1)}`;
	}

	if (slug === getJournalOverviewStoryPath()) {
		return WEBSITE_JOURNAL_PATH_SEGMENT;
	}

	if (slug.startsWith(`${STORYBLOK_JOURNAL_FOLDER}/`)) {
		return `${WEBSITE_JOURNAL_PATH_SEGMENT}/${slug.slice(STORYBLOK_JOURNAL_FOLDER.length + 1)}`;
	}

	if (slug.startsWith(`${STORYBLOK_JOURNAL_TAGS_FOLDER}/`)) {
		return getJournalTagWebsitePathTail(slug.slice(STORYBLOK_JOURNAL_TAGS_FOLDER.length + 1));
	}

	const volunteerOpportunitySlug = getVolunteerOpportunitySlugFromStoryblokSlug(storyblokSlug);
	if (volunteerOpportunitySlug) {
		return `${WEBSITE_VOLUNTEER_OPENINGS_PATH}/${volunteerOpportunitySlug}`;
	}

	const universitySlug = getUniversitySlugFromStoryblokSlug(storyblokSlug);
	if (universitySlug) {
		return `${WEBSITE_UNIVERSITIES_PATH}/${universitySlug}`;
	}

	if (isFolderOverviewStoryblokSlug(slug)) {
		return getParentPath(slug).slice(pagesPrefix.length);
	}

	if (slug.startsWith(pagesPrefix)) {
		return slug.slice(pagesPrefix.length);
	}

	return slug;
};

// `pages/circle/operation` → `operation`; the circles overview and every other story have no circle
export const getCircleSlugFromStoryblokSlug = (storyblokSlug: string): string | undefined => {
	const slug = normalizeStoryblokSlug(storyblokSlug);
	const circlesPrefix = `${STORYBLOK_CIRCLES_FOLDER}/`;

	return slug.startsWith(circlesPrefix) && slug !== getCirclesOverviewStoryPath()
		? slug.slice(circlesPrefix.length)
		: undefined;
};

export const getWebsiteRelativePathFromStoryblokSlug = (storyblokSlug: string): string => {
	const tail = getWebsitePathTailFromStoryblokSlug(storyblokSlug);

	return tail ? `/${tail}` : '/';
};

export const getWebsitePublicPath = (lang: string, currency: WebsiteCurrency, websitePathTail: string) => {
	const relativePath = websitePathTail ? `/${websitePathTail}` : '';

	return `${getWebsiteBasePath(lang, currency)}${relativePath}`;
};

// Every path one level below the openings or universities overview belongs to their own route
const isPageBehindOwnRoute = (slug: string) => {
	const pathTail = getWebsitePathTailFromStoryblokSlug(slug);

	return [WEBSITE_VOLUNTEER_OPENINGS_PATH, WEBSITE_UNIVERSITIES_PATH].some((path) => {
		const prefix = `${path}/`;

		return pathTail.startsWith(prefix) && !pathTail.slice(prefix.length).includes('/');
	});
};

const isShownPageStoryblokSlug = (slug: string) => slug.startsWith(pagesPrefix) && !isPageBehindOwnRoute(slug);

export const isRoutableWebsiteStoryblokSlug = (storyblokSlug: string) =>
	isShownPageStoryblokSlug(normalizeStoryblokSlug(storyblokSlug)) ||
	// Not normalized: the trailing slash tells the start page of a subfolder from an opening or a university
	getVolunteerOpportunitySlugFromStoryblokSlug(storyblokSlug) !== undefined ||
	getUniversitySlugFromStoryblokSlug(storyblokSlug) !== undefined;

type PublishedLink = {
	slug: string;
	is_folder: boolean;
	published: boolean;
	alternates?: { translated_slug: string }[];
};

/** Website path tails of every published page, including its translated slugs. */
export const getPublishedWebsitePathTails = (links: PublishedLink[], isIncluded = isRoutableWebsiteStoryblokSlug) => {
	const pathTails = new Set<string>();

	for (const link of links) {
		if (link.is_folder || !link.published) {
			continue;
		}

		for (const storyblokSlug of [link.slug, ...(link.alternates ?? []).map((alternate) => alternate.translated_slug)]) {
			if (isIncluded(storyblokSlug)) {
				pathTails.add(getWebsitePathTailFromStoryblokSlug(storyblokSlug));
			}
		}
	}

	return pathTails;
};

const DEDICATED_ROUTE_FOLDERS = [
	STORYBLOK_PROGRAMS_FOLDER,
	STORYBLOK_LOCAL_PARTNERS_FOLDER,
	STORYBLOK_FOCUSES_FOLDER,
	STORYBLOK_COUNTRIES_FOLDER,
	STORYBLOK_CAMPAIGNS_FOLDER,
	STORYBLOK_CIRCLES_FOLDER,
	STORYBLOK_PERSONS_FOLDER,
	STORYBLOK_JOURNAL_FOLDER,
];

/** A page rendered by the generic content page route, in any folder that has no route of its own. */
export const isContentPageStoryblokSlug = (storyblokSlug: string) => {
	const slug = normalizeStoryblokSlug(storyblokSlug);

	return isShownPageStoryblokSlug(slug) && !DEDICATED_ROUTE_FOLDERS.some((folder) => slug.startsWith(`${folder}/`));
};

export const isAllowedStoryblokPreviewSlug = (rawSlug: string) => {
	const slug = normalizeStoryblokSlug(rawSlug);

	if (isJournalGlobalsReferenceSlug(slug)) {
		return false;
	}

	return isRoutableWebsiteStoryblokSlug(rawSlug) || slug === STORYBLOK_LAYOUT_PATH;
};
