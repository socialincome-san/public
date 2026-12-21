import type {
	Article,
	ArticleType,
	Campaign,
	CampaignGlobals,
	CommunityGlobals,
	Country,
	CountryProfile,
	Document,
	Focus,
	Gallery,
	LocalPartner,
	MobileMoneyProvider,
	Page,
	Person,
	Program,
	Tag,
	University,
	VolunteerOpportunity,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { fetchStoryblokCampaignGlobals } from '@/integrations/storyblok/storyblok-campaign.integration';
import {
	fetchLatestPublishedStoryblokLinks,
	fetchPublishedStoryblokArticles,
	fetchStoryblokDatasourceEntries,
	fetchStoryblokLinks,
	fetchStoryblokStories,
	fetchStoryblokStoriesPage,
	fetchStoryblokStory,
} from '@/integrations/storyblok/storyblok-content.integration';
import { fetchStoryblokPrograms } from '@/integrations/storyblok/storyblok-program.integration';
import { verifyStoryblokWebhookSignature } from '@/integrations/storyblok/storyblok-webhook.integration';
import { defaultLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import {
	getCampaignStoryPath,
	getFolderOverviewStoryPath,
	getJournalArticleStoryPath,
	getJournalArticleTypeStoryPath,
	getJournalTagStoryPath,
	getMobileMoneyProviderStoryPath,
	getPersonStoryPath,
	getProgramStoryPath,
	getVolunteerOpportunitySlugFromStoryblokSlug,
	getVolunteerOpportunityStoryPath,
	getWebsitePathTailFromStoryblokSlug,
	isFolderOverviewStoryblokSlug,
	normalizeStoryblokSlug,
	STORYBLOK_CAMPAIGNS_FOLDER,
	STORYBLOK_COMMUNITY_GLOBALS_PATH,
	STORYBLOK_COUNTRIES_FOLDER,
	STORYBLOK_FOCUSES_FOLDER,
	STORYBLOK_LOCAL_PARTNERS_FOLDER,
	STORYBLOK_MOBILE_MONEY_PROVIDERS_FOLDER,
	STORYBLOK_PAGES_FOLDER,
	STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER,
} from '@/lib/storyblok/storyblok-paths';
import {
	COUNTRY_RELATIONS,
	FOCUS_RELATIONS,
	LOCAL_PARTNER_RELATIONS,
	PERSON_RELATIONS,
	STANDARD_ARTICLE_RELATIONS,
	STANDARD_STORY_RELATIONS,
} from '@/lib/storyblok/storyblok-relations';
import { humanizeIdentifier } from '@/lib/utils/string-utils';
import type { ISbStoriesParams, ISbStoryData } from '@storyblok/js';
import { draftMode } from 'next/headers';
import { cache } from 'react';
import type { ResolvedArticle, StoryblokPublishedLink, StoryTitleData } from './storyblok-content.types';

const CONTENT_TYPE = {
	article: 'article',
	articleType: 'articleType',
	campaign: 'Campaign',
	country: 'Country',
	countryProfile: 'countryProfile',
	document: 'document',
	focus: 'Focus',
	gallery: 'gallery',
	localPartner: 'Local Partner',
	mobileMoneyProvider: 'mobileMoneyProvider',
	person: 'person',
	tag: 'tag',
	university: 'university',
	volunteerOpportunity: 'volunteerOpportunity',
} as const;
const DEFAULT_PAGE_SIZE = 50;
const CONTENT_FIELD = 'content';
const EXCLUDED_FIELDS_FOR_COUNTING = 'content,leadText';
const STORIES_PATH_PARAMS = {
	countries: STORYBLOK_COUNTRIES_FOLDER,
	focuses: STORYBLOK_FOCUSES_FOLDER,
	localPartners: STORYBLOK_LOCAL_PARTNERS_FOLDER,
	campaigns: STORYBLOK_CAMPAIGNS_FOLDER,
} as const;
const PRIMARY_ROLES_DATASOURCE = 'primaryroles';
const CIRCLES_DATASOURCE = 'circles';
const PROJECTS_DATASOURCE = 'projects';
const WORK_STYLES_DATASOURCE = 'work-style';
const CONTRIBUTION_AREAS_DATASOURCE = 'contribution-areas';
const ROUTABLE_FOLDERS = [STORYBLOK_PAGES_FOLDER, STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER];

// One more than a teaser shows: inside an article it leaves that article out and still fills its row
const JOURNAL_TEASER_CANDIDATES = 4;

type StoryblokDatasourceEntry = {
	value: string;
	name: string;
	dimension_value?: string | null;
};

type StoryblokFilterQuery = Record<string, unknown>;

type CommunityPageContent = Page | Country | Program | Focus | LocalPartner | Campaign;

const fetchDatasourceEntriesCached = cache(
	async (datasourceSlug: string, language: string): Promise<Result<StoryblokDatasourceEntry[]>> =>
		fetchStoryblokDatasourceEntries<StoryblokDatasourceEntry>({
			datasource: datasourceSlug,
			dimension: language,
			per_page: 100,
		}),
);

const fetchStoryWithLanguageFallback = async <T>(slug: string, language: string): Promise<Result<T>> => {
	const params = await getStoryParams(language);
	const result = await fetchStoryblokStory<T>(slug, {
		...params,
		resolve_relations: STANDARD_STORY_RELATIONS,
	});
	if (result.success || result.status !== 404 || language === defaultLanguage) {
		return result.success ? result : resultFail('Could not fetch Storyblok story', result.status);
	}

	const fallback = await fetchStoryblokStory<T>(slug, {
		...(await getStoryParams(defaultLanguage)),
		resolve_relations: STANDARD_STORY_RELATIONS,
	});

	return fallback.success ? fallback : resultFail('Could not fetch Storyblok story', fallback.status);
};

// A folder such as pages/get-involved is no story; its URL shows the folder's overview story
const withFolderOverviewFallback = async <T>(
	slug: string,
	fetchStory: (storySlug: string) => Promise<Result<T>>,
): Promise<Result<T>> => {
	const result = await fetchStory(slug);
	const normalizedSlug = normalizeStoryblokSlug(slug);
	if (result.success || result.status !== 404 || !normalizedSlug.startsWith(`${STORYBLOK_PAGES_FOLDER}/`)) {
		return result;
	}
	// Legacy folder paths such as pages/programs normalize to their overview. Any other overview slug that was not
	// found is a missing story, not a folder (it would be a folder's overview itself), so it is not retried.
	if (isFolderOverviewStoryblokSlug(normalizedSlug)) {
		return normalizedSlug !== slug ? fetchStory(normalizedSlug) : result;
	}

	return fetchStory(getFolderOverviewStoryPath(normalizedSlug));
};

export const getStoryWithFallback = async <T>(slug: string, language: string): Promise<Result<T>> =>
	withFolderOverviewFallback(slug, (storySlug) => fetchStoryWithLanguageFallback<T>(storySlug, language));

export const getStoryTitle = async (slug: string, language: string): Promise<Result<StoryTitleData>> =>
	withFolderOverviewFallback(
		slug,
		async (storySlug) =>
			(await fetchStoryWithOptionalLanguageFallback<StoryTitleData>(storySlug, language)) ??
			resultFail('Story not found', 404),
	);

export const getOverviewArticlesCountForDefaultLang = async (): Promise<Result<number>> =>
	getArticleCount({
		displayInOverviewPage: { is: true },
	});

export const getArticleCountByTagForDefaultLang = async (tagId: string): Promise<Result<number>> =>
	getArticleCount(articleByTagsFilter(tagId));

export const getArticleCountByArticleTypeForDefaultLang = async (articleTypeId: string): Promise<Result<number>> =>
	getArticleCount(articlesByArticleTypeFilter(articleTypeId));

export const getArticleCountByAuthorForDefaultLang = async (authorId: string): Promise<Result<number>> =>
	getArticleCount(articlesByAuthorFilter(authorId));

export const getPersonsByUuids = async (
	language: string,
	personUuids: string[],
): Promise<Result<ISbStoryData<Person>[]>> => {
	const uuids = uniqueTrimmed(personUuids);
	if (uuids.length === 0) {
		return resultOk([]);
	}

	return fetchStoryblokStories<ISbStoryData<Person>>({
		...(await getStoryParams(language)),
		per_page: uuids.length,
		content_type: CONTENT_TYPE.person,
		by_uuids_ordered: uuids.join(','),
	});
};

export const getGalleriesByUuids = async (
	language: string,
	galleryUuids: string[],
): Promise<Result<ISbStoryData<Gallery>[]>> => {
	const uuids = uniqueTrimmed(galleryUuids);
	if (uuids.length === 0) {
		return resultOk([]);
	}

	return fetchStoryblokStories<ISbStoryData<Gallery>>({
		...(await getStoryParams(language)),
		per_page: uuids.length,
		content_type: CONTENT_TYPE.gallery,
		by_uuids_ordered: uuids.join(','),
	});
};

export const getPersonsByCountryOffice = async (
	language: string,
	isoCodes: string[],
): Promise<Result<ISbStoryData<Person>[]>> => {
	const countryOfficeCodes = isoCodes.map((code) => code.trim()).filter(Boolean);
	if (countryOfficeCodes.length === 0) {
		return resultOk([]);
	}

	return fetchStoryblokStories<ISbStoryData<Person>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.person,
		filter_query: { countryOffice: { any_in_array: countryOfficeCodes.join(',') } },
	});
};

const getDatasourceEntries = async (
	datasourceSlug: string,
	language: string,
	getDefaultLabel: (entry: StoryblokDatasourceEntry) => string = (entry) => entry.name,
): Promise<Result<Record<string, string>>> => {
	const result = await fetchDatasourceEntriesCached(datasourceSlug, language);
	if (!result.success) {
		return resultFail('Could not fetch Storyblok datasource entries');
	}

	return resultOk(
		Object.fromEntries(result.data.map((entry) => [entry.value, entry.dimension_value ?? getDefaultLabel(entry)])),
	);
};

// Circles and work styles store a slug as the entry name and the English text as the value.
// Circles show their slug ("Communication Circle") because the value alone ("Communication") reads like a role.
const getEntryValue = (entry: StoryblokDatasourceEntry): string => entry.value;

export const getPrimaryRoleLabels = async (language: string): Promise<Result<Record<string, string>>> =>
	getDatasourceEntries(PRIMARY_ROLES_DATASOURCE, language);

export const getCircleLabels = async (language: string): Promise<Result<Record<string, string>>> =>
	getDatasourceEntries(CIRCLES_DATASOURCE, language, (entry) => humanizeIdentifier(entry.name));

export const getProjectLabels = async (language: string): Promise<Result<Record<string, string>>> =>
	getDatasourceEntries(PROJECTS_DATASOURCE, language);

export const getWorkStyleLabels = async (language: string): Promise<Result<Record<string, string>>> =>
	getDatasourceEntries(WORK_STYLES_DATASOURCE, language, getEntryValue);

export const getContributionAreaLabels = async (language: string): Promise<Result<Record<string, string>>> =>
	getDatasourceEntries(CONTRIBUTION_AREAS_DATASOURCE, language);

export const getAllPersons = async (language: string): Promise<Result<ISbStoryData<Person>[]>> =>
	fetchStoryblokStories<ISbStoryData<Person>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.person,
	});

export const getUniversities = async (language: string): Promise<Result<ISbStoryData<University>[]>> =>
	fetchStoryblokStories<ISbStoryData<University>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.university,
	});

// A page exists for what is published in the default language, so a list follows that language and takes each
// translation that is published
const fetchStoriesWithTranslations = async <T extends { uuid: string }>(
	language: string,
	fetchStories: (language: string) => Promise<Result<T[]>>,
): Promise<Result<T[]>> => {
	const result = await fetchStories(defaultLanguage);
	if (!result.success || language === defaultLanguage) {
		return result;
	}
	const translatedResult = await fetchStories(language);
	if (!translatedResult.success) {
		return translatedResult;
	}
	const translations = new Map(translatedResult.data.map((story) => [story.uuid, story]));

	return resultOk(result.data.map((story) => translations.get(story.uuid) ?? story));
};

const MOBILE_MONEY_PROVIDERS_PREFIX = `${STORYBLOK_MOBILE_MONEY_PROVIDERS_FOLDER}/`;

// The preview route of the providers overview has this path, so a provider with this slug could not be reached
const MOBILE_MONEY_PROVIDERS_PREVIEW_SEGMENT = 'preview';

const fetchMobileMoneyProviders = async (language: string) =>
	fetchStoryblokStories<ISbStoryData<MobileMoneyProvider>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.mobileMoneyProvider,
		starts_with: MOBILE_MONEY_PROVIDERS_PREFIX,
	});

/** The providers that have a page: those directly in the folder, not in a subfolder such as an archive. */
export const getMobileMoneyProviders = async (language: string): Promise<Result<ISbStoryData<MobileMoneyProvider>[]>> => {
	const result = await fetchStoriesWithTranslations(language, fetchMobileMoneyProviders);

	return result.success
		? resultOk(
				result.data.filter(({ full_slug }) => {
					const providerSlug = normalizeStoryblokSlug(full_slug).slice(MOBILE_MONEY_PROVIDERS_PREFIX.length);

					return !providerSlug.includes('/') && providerSlug !== MOBILE_MONEY_PROVIDERS_PREVIEW_SEGMENT;
				}),
			)
		: result;
};

export const getMobileMoneyProvider = async (
	slug: string,
	language: string,
): Promise<Result<ISbStoryData<MobileMoneyProvider>>> => {
	// A decoded route segment can hold a slash, which would reach a story in a subfolder
	if (slug.includes('/')) {
		return resultFail('Mobile money provider not found', 404);
	}
	const result = await fetchStoryWithLanguageFallback<unknown>(getMobileMoneyProviderStoryPath(slug), language);
	if (!result.success) {
		return result;
	}

	// The folder also holds the overview page, which is no provider
	return isMobileMoneyProviderStory(result.data)
		? resultOk(result.data)
		: resultFail('Mobile money provider not found', 404);
};

export const getCountryProfiles = async (language: string): Promise<Result<ISbStoryData<CountryProfile>[]>> =>
	fetchStoriesWithTranslations(language, async (storyLanguage) =>
		fetchStoryblokStories<ISbStoryData<CountryProfile>>({
			...(await getStoryParams(storyLanguage)),
			content_type: CONTENT_TYPE.countryProfile,
		}),
	);

export const getDocuments = async (language: string): Promise<Result<ISbStoryData<Document>[]>> =>
	fetchStoryblokStories<ISbStoryData<Document>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.document,
	});

export const getCommunityPages = async (language: string): Promise<Result<ISbStoryData<CommunityPageContent>[]>> => {
	const result = await fetchStoryblokStories<ISbStoryData<CommunityPageContent>>({
		...(await getStoryParams(language)),
		starts_with: `${STORYBLOK_PAGES_FOLDER}/`,
		filter_query: { communityEnabled: { is: true } },
		excluding_fields: CONTENT_FIELD,
	});

	return result.success
		? resultOk(result.data.filter((story) => !isCampaignStory(story) || isListedCampaignStory(story)))
		: result;
};

/** Path tails (`about`, `programs/foo`) of the pages whose editors hid the donation form in the footer. */
export const getPathsWithoutFooterDonationForm = async (language: string): Promise<Result<string[]>> => {
	const result = await fetchStoryblokStories<ISbStoryData<unknown>>({
		...(await getStoryParams(language)),
		starts_with: `${STORYBLOK_PAGES_FOLDER}/`,
		filter_query: { hideFooterDonationForm: { is: true } },
		excluding_fields: CONTENT_FIELD,
	});

	return result.success
		? resultOk(result.data.map((story) => getWebsitePathTailFromStoryblokSlug(story.full_slug)))
		: result;
};

export const getOverviewArticleTypes = async (language: string): Promise<Result<ISbStoryData<ArticleType>[]>> => {
	const result = await fetchStoryblokStories<ISbStoryData<ArticleType>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.articleType,
		filter_query: { displayInOverviewPage: { is: true } },
		sort_by: 'content.sortOrder:asc:int',
	});

	return result.success ? result : resultOk([]);
};

export const getPublishedPageLinks = async (): Promise<Result<StoryblokPublishedLink[]>> =>
	fetchRoutableLinks((startsWith) => fetchStoryblokLinks<unknown>({ version: 'published', starts_with: startsWith }));

/** For the proxy, which runs outside the cached render and must see pages published since the deployment. */
export const getLatestPublishedPageLinks = async (): Promise<Result<StoryblokPublishedLink[]>> =>
	fetchRoutableLinks((startsWith) => fetchLatestPublishedStoryblokLinks<unknown>({ starts_with: startsWith }));

/** Fails for folders whose path has a page, such as pages/programs with its overview page. */
export const getPagelessFolderName = async (folderPath: string, language: string): Promise<Result<string>> => {
	const result = await getPublishedPageLinks();
	if (!result.success) {
		return result;
	}
	const folderPathTail = getWebsitePathTailFromStoryblokSlug(folderPath);
	const hasPage = result.data.some(
		(link) => !link.is_folder && link.published && getWebsitePathTailFromStoryblokSlug(link.slug) === folderPathTail,
	);
	const folder = hasPage ? undefined : result.data.find((link) => link.is_folder && link.slug === folderPath);
	const name = folder?.alternates?.find((alternate) => alternate.lang === language)?.name ?? folder?.name;

	return name ? resultOk(name) : resultFail('Pageless Storyblok folder not found', 404);
};

export const getTag = async (slug: string, language: string): Promise<Result<ISbStoryData<Tag>>> =>
	fetchTypedStoryWithFallback<ISbStoryData<Tag>>(getJournalTagStoryPath(slug), language);

export const getArticleType = async (slug: string, language: string): Promise<Result<ISbStoryData<ArticleType>>> =>
	fetchTypedStoryWithFallback<ISbStoryData<ArticleType>>(getJournalArticleTypeStoryPath(slug), language);

export const getCountries = async (language: string): Promise<Result<ISbStoryData<Country>[]>> => {
	const result = await fetchFilteredStoriesWithDraftFallback(
		language,
		STORIES_PATH_PARAMS.countries,
		isCountryStory,
		COUNTRY_RELATIONS,
	);
	if (!result.success || language === defaultLanguage) {
		return result;
	}

	// A translation stays published after its default-language story is unpublished, but the page only exists for
	// stories published in the default language
	const defaultLanguageResult = await getCountries(defaultLanguage);
	if (!defaultLanguageResult.success) {
		return defaultLanguageResult;
	}
	const pageUuids = new Set(defaultLanguageResult.data.map(({ uuid }) => uuid));

	return resultOk(result.data.filter(({ uuid }) => pageUuids.has(uuid)));
};

export const getPrograms = async (language: string): Promise<Result<ISbStoryData<Program>[]>> => {
	const { version } = await getStoryParams(language);

	return fetchStoryblokPrograms(language, version);
};

export const getCampaigns = async (language: string): Promise<Result<ISbStoryData<Campaign>[]>> => {
	const result = await fetchFilteredStoriesWithDraftFallback(language, STORIES_PATH_PARAMS.campaigns, isListedCampaignStory);

	return result.success ? result : resultOk([]);
};

export const getProgramBySlug = async (slug: string, language: string): Promise<Result<ISbStoryData<Program>>> => {
	const result = await fetchStoryWithOptionalLanguageFallback<ISbStoryData<Program>>(
		getProgramStoryPath(slug),
		language,
		STANDARD_STORY_RELATIONS,
	);

	return result ?? resultFail('Program not found', 404);
};

export const getCampaignBySlug = async (slug: string, language: string): Promise<Result<ISbStoryData<Campaign>>> => {
	const result = await fetchStoryWithOptionalLanguageFallback<ISbStoryData<Campaign>>(
		getCampaignStoryPath(slug),
		language,
		STANDARD_STORY_RELATIONS,
	);

	return result ?? resultFail('Campaign not found', 404);
};

export const getCountryBySlug = async (slug: string, language: string): Promise<Result<ISbStoryData<Country>>> => {
	const selected = await findCountry(language, (country) => matchesStorySlug(country, slug));
	if (selected) {
		return resultOk(selected);
	}
	if (language !== defaultLanguage) {
		const fallback = await findCountry(defaultLanguage, (country) => matchesStorySlug(country, slug));
		if (fallback) {
			return resultOk(fallback);
		}
	}

	return resultFail('Country not found', 404);
};

export const getCountryByIsoCode = async (isoCode: string, language: string): Promise<Result<ISbStoryData<Country>>> => {
	const normalizedIsoCode = isoCode.trim().toLowerCase();
	const matchesIsoCode = (country: ISbStoryData<Country>) =>
		country.content.isoCode?.toString().trim().toLowerCase() === normalizedIsoCode;
	const selected = await findCountry(language, matchesIsoCode);
	if (selected) {
		return resultOk(selected);
	}
	if (language !== defaultLanguage) {
		const fallback = await findCountry(defaultLanguage, matchesIsoCode);
		if (fallback) {
			return resultOk(fallback);
		}
	}

	return resultFail('Country not found', 404);
};

export const getLocalPartners = async (language: string): Promise<Result<ISbStoryData<LocalPartner>[]>> => {
	const result = await fetchFilteredStoriesWithDraftFallback(
		language,
		STORIES_PATH_PARAMS.localPartners,
		isLocalPartnerStory,
		LOCAL_PARTNER_RELATIONS,
	);

	return result.success ? result : resultFail('Could not fetch Storyblok local partners');
};

export const getLocalPartnerBySlug = async (slug: string, language: string): Promise<Result<ISbStoryData<LocalPartner>>> => {
	const selected = await findLocalPartner(language, slug);
	if (selected) {
		return resultOk(selected);
	}
	if (language !== defaultLanguage) {
		const fallback = await findLocalPartner(defaultLanguage, slug);
		if (fallback) {
			return resultOk(fallback);
		}
	}

	return resultFail('Local partner not found', 404);
};

export const getFocuses = async (language: string): Promise<Result<ISbStoryData<Focus>[]>> => {
	const result = await fetchFilteredStoriesWithDraftFallback(
		language,
		STORIES_PATH_PARAMS.focuses,
		isFocusStory,
		FOCUS_RELATIONS,
	);

	return result.success ? result : resultFail('Could not fetch Storyblok focuses');
};

export const getFocusBySlug = async (slug: string, language: string): Promise<Result<ISbStoryData<Focus>>> => {
	const selected = await findFocus(language, slug);
	if (selected) {
		return resultOk(selected);
	}
	if (language !== defaultLanguage) {
		const fallback = await findFocus(defaultLanguage, slug);
		if (fallback) {
			return resultOk(fallback);
		}
	}

	return resultFail('Focus not found', 404);
};

export const getCommunityGlobals = async (language: string): Promise<Result<ISbStoryData<CommunityGlobals>>> =>
	fetchTypedStoryWithFallback<ISbStoryData<CommunityGlobals>>(STORYBLOK_COMMUNITY_GLOBALS_PATH, language);

export const getCampaignGlobals = async (language: string): Promise<Result<ISbStoryData<CampaignGlobals> | null>> =>
	fetchStoryblokCampaignGlobals(language);

export const getPerson = async (slug: string, language: string): Promise<Result<ISbStoryData<Person>>> =>
	fetchTypedStoryWithFallback<ISbStoryData<Person>>(getPersonStoryPath(slug), language, PERSON_RELATIONS);

const fetchVolunteerOpportunities = async (language: string) =>
	fetchStoryblokStories<ISbStoryData<VolunteerOpportunity>>({
		...(await getStoryParams(language)),
		content_type: CONTENT_TYPE.volunteerOpportunity,
		starts_with: `${STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER}/`,
		sort_by: 'position:asc',
	});

/** The openings that have a page, in the order of the folder in Storyblok, which editors sort by hand. */
export const getVolunteerOpportunities = async (language: string): Promise<Result<ISbStoryData<VolunteerOpportunity>[]>> => {
	// A page exists for what is published in the default language, whatever the state of its translations
	const result = await fetchVolunteerOpportunities(defaultLanguage);
	if (!result.success) {
		return resultFail('Could not fetch volunteer opportunities');
	}
	const opportunities = result.data.filter(
		(story) => getVolunteerOpportunitySlugFromStoryblokSlug(story.full_slug) !== undefined,
	);
	if (language === defaultLanguage) {
		return resultOk(opportunities);
	}

	const translatedResult = await fetchVolunteerOpportunities(language);
	if (!translatedResult.success) {
		return resultFail('Could not fetch volunteer opportunities');
	}
	const translations = new Map(translatedResult.data.map((story) => [story.uuid, story]));

	return resultOk(opportunities.map((story) => translations.get(story.uuid) ?? story));
};

export const getVolunteerOpportunity = async (
	slug: string,
	language: string,
): Promise<Result<ISbStoryData<VolunteerOpportunity>>> => {
	const storyPath = getVolunteerOpportunityStoryPath(slug);
	// A decoded route segment can hold a slash, which would reach a story in a subfolder
	if (getVolunteerOpportunitySlugFromStoryblokSlug(storyPath) !== slug) {
		return resultFail('Volunteer opportunity not found', 404);
	}
	const result = await fetchStoryWithLanguageFallback<unknown>(storyPath, language);
	if (!result.success) {
		return result;
	}

	// Any story saved in the folder has a published link, but only an opening has a page
	return isVolunteerOpportunityStory(result.data)
		? resultOk(result.data)
		: resultFail('Volunteer opportunity not found', 404);
};

export const getArticlesByTag = async (tagId: string, language: string): Promise<Result<ISbStoryData<ResolvedArticle>[]>> =>
	fetchResolvedArticles(language, articleByTagsFilter(tagId));

export const getArticlesByArticleType = async (
	articleTypeId: string,
	language: string,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> =>
	fetchResolvedArticles(language, articlesByArticleTypeFilter(articleTypeId));

export const getArticlesByAuthor = async (
	authorId: string,
	language: string,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => fetchResolvedArticles(language, articlesByAuthorFilter(authorId));

export const getOverviewArticles = async (
	language: string,
	idsToIgnore?: string,
	limit?: number,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const params: ISbStoriesParams = {
		...(await getStoryParams(language)),
		per_page: limit ?? DEFAULT_PAGE_SIZE,
		excluding_fields: CONTENT_FIELD,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		sort_by: 'first_published_at:desc',
		content_type: CONTENT_TYPE.article,
		filter_query: { displayInOverviewPage: { is: true } },
		...(idsToIgnore ? { excluding_ids: idsToIgnore } : {}),
	};
	const result = limit ? await fetchStoryblokStoriesPage<unknown>(params) : await fetchStoryblokStories<unknown>(params);
	if (!result.success) {
		return resultOk([]);
	}
	const stories = 'stories' in result.data ? result.data.stories : result.data;

	return resultOk(stories.filter(isResolvedArticle));
};

export const getPublishedJournalArticles = async (language: string): Promise<Result<ISbStoryData<Article>[]>> => {
	const result = await fetchPublishedStoryblokArticles<ISbStoryData<Article>>({
		language,
		version: 'published',
		per_page: DEFAULT_PAGE_SIZE,
		excluding_fields: CONTENT_FIELD,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		sort_by: 'first_published_at:desc',
		content_type: CONTENT_TYPE.article,
	});

	return result.success ? resultOk(result.data.filter(isArticleStory)) : result;
};

export const getLatestJournalArticles = async (
	language: string,
	limit = JOURNAL_TEASER_CANDIDATES,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const result = await getOverviewArticles(language, undefined, limit);

	return resultOk(result.success ? result.data.slice(0, limit) : []);
};

export const getLatestArticlesByTag = async (
	tagId: string,
	language: string,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => fetchLatestResolvedArticles(language, articleByTagsFilter(tagId));

export const getLatestArticlesByArticleType = async (
	articleTypeId: string,
	language: string,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> =>
	fetchLatestResolvedArticles(language, articlesByArticleTypeFilter(articleTypeId));

export const getLatestArticlesByAuthor = async (
	authorId: string,
	language: string,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> =>
	fetchLatestResolvedArticles(language, articlesByAuthorFilter(authorId));

export const getArticlesByUuids = async (
	language: string,
	articleUuids: string[],
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const uuids = uniqueTrimmed(articleUuids);
	if (uuids.length === 0) {
		return resultOk([]);
	}
	const result = await fetchStoryblokStoriesPage<unknown>({
		...(await getStoryParams(language)),
		per_page: uuids.length,
		excluding_fields: CONTENT_FIELD,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		content_type: CONTENT_TYPE.article,
		by_uuids_ordered: uuids.join(','),
	});

	return result.success ? resultOk(result.data.stories.filter(isResolvedArticle)) : resultOk([]);
};

export const getArticle = async (language: string, slug: string): Promise<Result<ISbStoryData<ResolvedArticle>>> => {
	const result = await fetchStoryWithOptionalLanguageFallback<unknown>(
		getJournalArticleStoryPath(slug),
		language,
		STANDARD_ARTICLE_RELATIONS,
	);
	if (!result) {
		return resultFail('Article not found', 404);
	}
	if (!result.success) {
		return resultFail(result.error, result.status);
	}
	// The journal overview story lives in the same folder as the articles
	if (!isArticleStory(result.data)) {
		return resultFail('Article not found', 404);
	}
	if (!isResolvedArticle(result.data)) {
		return resultFail('Article relations are unresolved');
	}

	return resultOk(result.data);
};

export const getRelativeArticles = async (
	authorIds: string[],
	articleId: number,
	tags: string[],
	language: string,
	numberOfArticles: number,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const related = await fetchStoryblokStoriesPage<unknown>({
		...(await getStoryParams(language)),
		per_page: numberOfArticles,
		excluding_fields: CONTENT_FIELD,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		sort_by: 'first_published_at:desc',
		excluding_ids: articleId.toString(),
		content_type: CONTENT_TYPE.article,
		filter_query: createRelativeArticlesFilter(tags, authorIds),
	});
	let articles = related.success ? related.data.stories.filter(isResolvedArticle) : [];
	if (articles.length < numberOfArticles) {
		const idsToIgnore = [...articles.map((story) => story.id), articleId].join(',');
		const overview = await getOverviewArticles(language, idsToIgnore, numberOfArticles - articles.length);
		if (overview.success) {
			articles = [...articles, ...overview.data];
		}
	}

	return resultOk(articles);
};

const getStoryParams = async (language: string): Promise<ISbStoriesParams> => ({
	language,
	version: (await draftMode()).isEnabled ? 'draft' : 'published',
});

const fetchStoryWithOptionalLanguageFallback = async <T>(
	slug: string,
	language: string,
	resolveRelations?: string[],
): Promise<Result<T> | undefined> => {
	const result = await fetchStoryblokStory<T>(slug, {
		...(await getStoryParams(language)),
		...(resolveRelations ? { resolve_relations: resolveRelations } : {}),
	});
	if (result.success || result.status !== 404) {
		return result;
	}
	if (language === defaultLanguage) {
		return undefined;
	}
	const fallback = await fetchStoryblokStory<T>(slug, {
		...(await getStoryParams(defaultLanguage)),
		...(resolveRelations ? { resolve_relations: resolveRelations } : {}),
	});

	return fallback.success || fallback.status !== 404 ? fallback : undefined;
};

const fetchTypedStoryWithFallback = async <T>(
	slug: string,
	language: string,
	resolveRelations?: string[],
): Promise<Result<T>> => {
	const result = await fetchStoryWithOptionalLanguageFallback<T>(slug, language, resolveRelations);

	return result ?? resultFail('Storyblok content not found', 404);
};

const fetchFilteredStoriesWithDraftFallback = async <T>(
	language: string,
	folder: string,
	isExpectedStory: (story: unknown) => story is T,
	resolveRelations?: string[],
): Promise<Result<T[]>> => {
	const baseParams: ISbStoriesParams = {
		...(await getStoryParams(language)),
		starts_with: `${folder}/`,
		...(resolveRelations ? { resolve_relations: resolveRelations } : {}),
	};
	const result = await fetchStoryblokStories<unknown>(baseParams);
	if (!result.success) {
		return resultFail('Could not fetch Storyblok stories');
	}
	const stories = result.data.filter(isExpectedStory);
	if (stories.length > 0 || !shouldFallbackToDraft(baseParams.version)) {
		return resultOk(stories);
	}

	const draftResult = await fetchStoryblokStories<unknown>({ ...baseParams, version: 'draft' });

	return draftResult.success
		? resultOk(draftResult.data.filter(isExpectedStory))
		: resultFail('Could not fetch Storyblok stories');
};

const shouldFallbackToDraft = (version: ISbStoriesParams['version']): boolean =>
	process.env.NODE_ENV !== 'production' && version === 'published';

const getArticleCount = async (filterQuery: StoryblokFilterQuery): Promise<Result<number>> => {
	const result = await fetchStoryblokStoriesPage<unknown>({
		...(await getStoryParams(defaultLanguage)),
		per_page: 1,
		excluding_fields: EXCLUDED_FIELDS_FOR_COUNTING,
		content_type: CONTENT_TYPE.article,
		filter_query: filterQuery,
	});

	return result.success ? resultOk(result.data.total) : resultFail('Could not count Storyblok articles');
};

const fetchResolvedArticles = async (
	language: string,
	filterQuery: StoryblokFilterQuery,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const result = await fetchStoryblokStories<unknown>({
		...(await getStoryParams(language)),
		per_page: DEFAULT_PAGE_SIZE,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		excluding_fields: CONTENT_FIELD,
		sort_by: 'first_published_at:desc',
		content_type: CONTENT_TYPE.article,
		filter_query: filterQuery,
	});

	return result.success ? resultOk(result.data.filter(isResolvedArticle)) : resultOk([]);
};

const fetchLatestResolvedArticles = async (
	language: string,
	filterQuery: StoryblokFilterQuery,
): Promise<Result<ISbStoryData<ResolvedArticle>[]>> => {
	const result = await fetchStoryblokStoriesPage<unknown>({
		...(await getStoryParams(language)),
		// A full page, so stories with unresolved relations can't leave the teaser short.
		per_page: DEFAULT_PAGE_SIZE,
		excluding_fields: CONTENT_FIELD,
		resolve_relations: STANDARD_ARTICLE_RELATIONS,
		sort_by: 'first_published_at:desc',
		content_type: CONTENT_TYPE.article,
		filter_query: filterQuery,
	});

	return result.success
		? resultOk(result.data.stories.filter(isResolvedArticle).slice(0, JOURNAL_TEASER_CANDIDATES))
		: result;
};

const isResolvedRelation = (value: unknown): value is ISbStoryData =>
	typeof value === 'object' &&
	value !== null &&
	'content' in value &&
	typeof value.content === 'object' &&
	value.content !== null;

const isResolvedArticle = (story: unknown): story is ISbStoryData<ResolvedArticle> => {
	if (!isResolvedRelation(story) || !isResolvedRelation(story.content.author) || !isResolvedRelation(story.content.type)) {
		return false;
	}
	const { tags } = story.content;

	return tags === undefined || tags === null || (Array.isArray(tags) && tags.every(isResolvedRelation));
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isArticleStory = (story: unknown): story is ISbStoryData<Article> =>
	isRecord(story) && isRecord(story.content) && story.content.component === CONTENT_TYPE.article;

const isStoryWithComponent = (story: unknown, component: string): story is ISbStoryData<Record<string, unknown>> =>
	isResolvedRelation(story) &&
	'component' in story.content &&
	typeof story.content.component === 'string' &&
	story.content.component.toLowerCase() === component.toLowerCase();

const isVolunteerOpportunityStory = (story: unknown): story is ISbStoryData<VolunteerOpportunity> =>
	isStoryWithComponent(story, CONTENT_TYPE.volunteerOpportunity);

const isMobileMoneyProviderStory = (story: unknown): story is ISbStoryData<MobileMoneyProvider> =>
	isStoryWithComponent(story, CONTENT_TYPE.mobileMoneyProvider);

const isCountryStory = (story: unknown): story is ISbStoryData<Country> => isStoryWithComponent(story, CONTENT_TYPE.country);

const isCampaignStory = (story: unknown): story is ISbStoryData<Campaign> =>
	isStoryWithComponent(story, CONTENT_TYPE.campaign);

const isListedCampaignStory = (story: unknown): story is ISbStoryData<Campaign> =>
	isCampaignStory(story) && story.content.public === true && story.content.approved === true;

const isLocalPartnerStory = (story: unknown): story is ISbStoryData<LocalPartner> =>
	isStoryWithComponent(story, CONTENT_TYPE.localPartner);

const isFocusStory = (story: unknown): story is ISbStoryData<Focus> => isStoryWithComponent(story, CONTENT_TYPE.focus);

const isStoryblokPublishedLink = (value: unknown): value is StoryblokPublishedLink =>
	typeof value === 'object' &&
	value !== null &&
	'slug' in value &&
	'is_folder' in value &&
	'published' in value &&
	typeof value.slug === 'string' &&
	typeof value.is_folder === 'boolean' &&
	typeof value.published === 'boolean';

const isPublishedLinkAlternate = (value: unknown): value is NonNullable<StoryblokPublishedLink['alternates']>[number] =>
	typeof value === 'object' &&
	value !== null &&
	'lang' in value &&
	'translated_slug' in value &&
	typeof value.lang === 'string' &&
	typeof value.translated_slug === 'string';

// A malformed translation is dropped on its own, so its page stays listed under the slugs that are valid
const toPublishedLinks = (values: unknown[]): StoryblokPublishedLink[] =>
	values.filter(isStoryblokPublishedLink).map((link) => {
		const alternates: unknown = link.alternates;

		return { ...link, alternates: Array.isArray(alternates) ? alternates.filter(isPublishedLinkAlternate) : undefined };
	});

// One failed folder fails the whole list: a partial list would answer 404 for the pages it lacks
const fetchRoutableLinks = async (
	fetchLinks: (startsWith: string) => Promise<Result<unknown[]>>,
): Promise<Result<StoryblokPublishedLink[]>> => {
	const results = await Promise.all(ROUTABLE_FOLDERS.map((folder) => fetchLinks(`${folder}/`)));
	const links: unknown[] = [];
	for (const result of results) {
		if (!result.success) {
			return resultFail('Could not fetch Storyblok page links');
		}
		links.push(...result.data);
	}

	return resultOk(toPublishedLinks(links));
};

const uniqueTrimmed = (values: string[]): string[] => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const matchesStorySlug = <T>(story: ISbStoryData<T>, slug: string): boolean =>
	story.slug === slug.trim() || story.full_slug?.split('/').at(-1) === slug.trim();

const findCountry = async (
	language: string,
	predicate: (country: ISbStoryData<Country>) => boolean,
): Promise<ISbStoryData<Country> | undefined> => {
	const result = await getCountries(language);

	return result.success ? result.data.find(predicate) : undefined;
};

export const verifyStoryblokWebhook = (rawBody: string, signature: string | null): Result<true> => {
	const valid = verifyStoryblokWebhookSignature(rawBody, signature, process.env.STORYBLOK_WEBHOOK_SECRET);
	if (!valid) {
		return resultFail('Unauthorized');
	}

	return resultOk(true);
};

const findLocalPartner = async (language: string, slug: string): Promise<ISbStoryData<LocalPartner> | undefined> => {
	const result = await getLocalPartners(language);

	return result.success ? result.data.find((story) => matchesStorySlug(story, slug)) : undefined;
};

const findFocus = async (language: string, slug: string): Promise<ISbStoryData<Focus> | undefined> => {
	const normalizedSlug = slug.trim();
	const result = await getFocuses(language);

	return result.success
		? result.data.find(
				(story) => matchesStorySlug(story, normalizedSlug) || story.content.portalSlug?.trim() === normalizedSlug,
			)
		: undefined;
};

const articleByTagsFilter = (tagId: string) => ({ tags: { any_in_array: tagId } });

const articlesByArticleTypeFilter = (articleTypeId: string) => ({ type: { in: articleTypeId } });

const authorFilters = (authorIds: string[]) => [
	{ author: { in: authorIds.join(',') } },
	{ coAuthors: { any_in_array: authorIds.join(',') } },
];

const articlesByAuthorFilter = (authorId: string) => ({ __or: authorFilters([authorId]) });

const createRelativeArticlesFilter = (tags: string[], authorIds: string[]) => ({
	__or: [...authorFilters(authorIds), ...(tags.length > 0 ? [{ tags: { in_array: tags.join(',') } }] : [])],
});
