import { findPathTails, getLinkPathTails } from '@/app/[lang]/[currency]/page-metadata';
import { getSdgPathTail } from '@/components/sdg/sdg.utils';
import { getCampaignPortalSlug, getCampaignStoryblokSlug } from '@/components/storyblok/campaign/campaign.utils';
import { hasUniversityPage } from '@/components/storyblok/university/university.utils';
import { isVolunteerOpportunityOpen } from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import { type Campaign } from '@/generated/storyblok/types/109655/storyblok-components';
import { defaultLanguage, mainWebsiteLanguages } from '@/lib/i18n/utils';
import {
	getUniversitySlugFromStoryblokSlug,
	getVolunteerOpportunitySlugFromStoryblokSlug,
	getWebsitePathTailFromStoryblokSlug,
	WEBSITE_JOURNAL_PATH_SEGMENT,
} from '@/lib/storyblok/storyblok-paths';
import { getCanonicalPath, getHreflangPaths } from '@/lib/utils/metadata';
import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import { isExcludedFromSitemap } from '@/lib/utils/sitemap-exclusions';
import { getTodayMs } from '@/lib/utils/today';
import {
	getCampaigns,
	getPublishedPageLinks,
	getUniversities,
	getVolunteerOpportunities,
} from '@/modules/storyblok-content/storyblok-content.cache';
import type { StoryblokPublishedLink } from '@/modules/storyblok-content/storyblok-content.types';
import { SDG_GOALS } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { type ISbStoryData } from '@storyblok/js';
import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

// Resolved like the head's canonical and hreflang, which Next.js resolves against metadataBase.
const absoluteUrl = (path: string) => new URL(path, WEBSITE_ORIGIN).href;

// An opening outside its posting period keeps its page, which is not indexed. When the openings cannot be loaded,
// none is listed: a closed one must not get in.
const collectListedOpeningSlugs = async () => {
	const [result, todayMs] = await Promise.all([getVolunteerOpportunities(defaultLanguage), getTodayMs()]);
	if (!result.success) {
		console.error('Failed to load volunteer openings for the sitemap', result.error);

		return new Set<string>();
	}

	return new Set(result.data.filter(({ content }) => isVolunteerOpportunityOpen(content, todayMs)).map(({ slug }) => slug));
};

// A university without a page answers 404. When the universities cannot be loaded, none is listed.
const collectListedUniversitySlugs = async () => {
	const result = await getUniversities(defaultLanguage);
	if (!result.success) {
		console.error('Failed to load universities for the sitemap', result.error);

		return new Set<string>();
	}

	return new Set(result.data.filter(hasUniversityPage).map(({ slug }) => slug));
};

const collectStoryblokPathTails = (
	links: StoryblokPublishedLink[],
	listedOpeningSlugs: Set<string>,
	listedUniversitySlugs: Set<string>,
) =>
	links.flatMap((link) => {
		// Campaigns are listed from their own stories below.
		if (link.is_folder || !link.published || getWebsitePathTailFromStoryblokSlug(link.slug).startsWith('campaigns/')) {
			return [];
		}
		const openingSlug = getVolunteerOpportunitySlugFromStoryblokSlug(link.slug);
		if (openingSlug !== undefined && !listedOpeningSlugs.has(openingSlug)) {
			return [];
		}
		const universitySlug = getUniversitySlugFromStoryblokSlug(link.slug);
		if (universitySlug !== undefined && !listedUniversitySlugs.has(universitySlug)) {
			return [];
		}

		return [...getLinkPathTails(link).values()];
	});

// The campaign overview's rule (`isListedCampaignStory`: public and approved), repeated so the sitemap does not rely on
// how `getCampaigns` filters. The campaign page answers 404 without a portal slug.
const isPublicCampaign = (story: ISbStoryData<Campaign>) =>
	story.content.public === true && story.content.approved === true && getCampaignPortalSlug(story.content) !== '';

const collectCampaignPathTails = async () => {
	const result = await getCampaigns(defaultLanguage);
	if (!result.success) {
		return [];
	}

	return result.data.flatMap((story) => {
		const slug = getCampaignStoryblokSlug(story).trim();

		return slug && isPublicCampaign(story) ? [`campaigns/${slug}`] : [];
	});
};

// Pages rendered by code, not from a Storyblok story
const STATIC_PATH_TAILS = [
	WEBSITE_JOURNAL_PATH_SEGMENT,
	'open-research/country-eligibility',
	getSdgPathTail(),
	...SDG_GOALS.map((goal) => getSdgPathTail(goal)),
];

/**
 * One entry per language URL that is its own canonical. A language without a published translation renders
 * the fallback content with the translation as canonical, so it is neither listed nor named as an alternate.
 * Every entry of a page carries the hreflang set its head renders. Only the canonical currency is listed: the
 * other currencies show the same content with converted amounts. A page whose path is excluded in any language is
 * left out in every language, so no entry names an excluded URL as an alternate.
 */
const buildEntries = (links: StoryblokPublishedLink[], pathTail: string): MetadataRoute.Sitemap => {
	const pathTails = findPathTails(links, pathTail);
	if ([pathTail, ...pathTails.values()].some(isExcludedFromSitemap)) {
		return [];
	}

	const languages = Object.fromEntries(
		Object.entries(getHreflangPaths(pathTails)).map(([hreflang, path]) => [hreflang, absoluteUrl(path)]),
	);

	return mainWebsiteLanguages.flatMap((lang) => {
		const canonicalPath = pathTails.get(lang) === pathTail ? getCanonicalPath(lang, pathTails) : undefined;

		return canonicalPath ? [{ url: absoluteUrl(canonicalPath), alternates: { languages } }] : [];
	});
};

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
	// Prerendered, the sitemap kept listing unpublished pages until the next deployment. Rendered per request,
	// it reads the Storyblok cache that the publish webhook revalidates.
	await connection();

	try {
		const linksResult = await getPublishedPageLinks();
		if (!linksResult.success) {
			console.error('Failed to generate sitemap', linksResult.error);

			return [];
		}

		const pathTails = new Set([
			...collectStoryblokPathTails(
				linksResult.data,
				await collectListedOpeningSlugs(),
				await collectListedUniversitySlugs(),
			),
			...(await collectCampaignPathTails()),
			...STATIC_PATH_TAILS,
		]);

		return [...pathTails]
			.sort((left, right) => left.localeCompare(right))
			.flatMap((pathTail) => buildEntries(linksResult.data, pathTail));
	} catch (error) {
		console.error('Failed to generate sitemap', error);

		return [];
	}
};

export default sitemap;
