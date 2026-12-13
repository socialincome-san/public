import {
	defaultCurrency,
	defaultLanguage,
	isMainWebsiteLanguage,
	mainWebsiteLanguages,
	type WebsiteLanguage,
} from '@/lib/i18n/utils';
import {
	getWebsitePathTailFromStoryblokSlug,
	getWebsitePublicPath,
	isRoutableWebsiteStoryblokSlug,
} from '@/lib/storyblok/storyblok-paths';
import {
	formatPageDescription,
	getCanonicalPath,
	getContentLanguage,
	getWebsitePageMetadata,
	type LanguagePathTails,
	type WebsitePageMetadata,
} from '@/lib/utils/metadata';
import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import { getWebPageStructuredData } from '@/lib/utils/structured-data';
import { getPublishedPageLinks } from '@/modules/storyblok-content/storyblok-content.cache';
import type { StoryblokPublishedLink } from '@/modules/storyblok-content/storyblok-content.types';

const isInvalidPathTail = (pathTail: string) =>
	mainWebsiteLanguages.some((websiteLang) => pathTail === websiteLang || pathTail.startsWith(`${websiteLang}/`));

const toPathTail = (slug: string): string | undefined => {
	if (!isRoutableWebsiteStoryblokSlug(slug)) {
		return undefined;
	}

	const pathTail = getWebsitePathTailFromStoryblokSlug(slug);
	if (pathTail.startsWith('auth/') || isInvalidPathTail(pathTail)) {
		return undefined;
	}

	return pathTail;
};

/** The published translations of a Storyblok page and the path each one lives at. */
export const getLinkPathTails = (link: StoryblokPublishedLink): LanguagePathTails => {
	const languages: LanguagePathTails = new Map();
	const enAlternate = link.alternates?.find((alternate) => alternate.lang === defaultLanguage);
	const defaultPathTail = toPathTail(link.slug);

	if (defaultPathTail !== undefined && enAlternate?.published !== false) {
		languages.set(defaultLanguage, defaultPathTail);
	}

	for (const alternate of link.alternates ?? []) {
		const { lang } = alternate;
		if (!isMainWebsiteLanguage(lang) || alternate.published !== true) {
			continue;
		}

		const pathTail = toPathTail(alternate.translated_slug);
		if (pathTail !== undefined) {
			languages.set(lang, pathTail);
		}
	}

	return languages;
};

const isLinkAt = (link: StoryblokPublishedLink, pathTail: string) =>
	[link.slug, ...(link.alternates ?? []).map((alternate) => alternate.translated_slug)].some(
		(slug) => toPathTail(slug) === pathTail,
	);

// Pages rendered by code whose story in Storyblok only makes them linkable. The story's translations say
// nothing about the page, which the i18n files translate into every language.
const LINK_ONLY_STORY_PATH_TAILS = new Set(['open-research/country-eligibility']);

/** Paths without a published Storyblok page, such as the journal index, are translated through the i18n files. */
export const findPathTails = (links: StoryblokPublishedLink[], pathTail: string): LanguagePathTails => {
	const link = LINK_ONLY_STORY_PATH_TAILS.has(pathTail)
		? undefined
		: links.find((candidate) => !candidate.is_folder && candidate.published && isLinkAt(candidate, pathTail));
	const pathTails = link ? getLinkPathTails(link) : new Map<WebsiteLanguage, string>();

	return pathTails.size > 0 ? pathTails : new Map(mainWebsiteLanguages.map((language) => [language, pathTail]));
};

const getPagePathTails = async (pathTail: string) => {
	const result = await getPublishedPageLinks();

	return findPathTails(result.success ? result.data : [], pathTail);
};

export const getPageCanonicalPath = async (lang: WebsiteLanguage, pathTail: string) =>
	getCanonicalPath(lang, await getPagePathTails(pathTail));

export const getPageMetadata = async (lang: WebsiteLanguage, pathTail: string, page: WebsitePageMetadata) =>
	getWebsitePageMetadata(lang, await getPagePathTails(pathTail), page);

/** WebPage data with the canonical URL and content language that `getPageMetadata` gives the same page. */
export const getPageStructuredData = async (
	lang: WebsiteLanguage,
	pathTail: string,
	page: { title: string; description?: string | null },
) => {
	const pathTails = await getPagePathTails(pathTail);
	const canonicalPath = getCanonicalPath(lang, pathTails) ?? getWebsitePublicPath(lang, defaultCurrency, pathTail);

	return getWebPageStructuredData({
		url: `${WEBSITE_ORIGIN}${canonicalPath}`,
		name: page.title,
		description: formatPageDescription(page.description),
		inLanguage: getContentLanguage(lang, pathTails) ?? lang,
	});
};
