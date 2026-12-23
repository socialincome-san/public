import { isPaybackAudience } from '@/components/donation-wizard/payback/payback-link';
import { SDG_PATH_SEGMENT, SDG_SLUG_REGEX } from '@/components/sdg/sdg-slug';
import { getPublishedWebsitePathTails } from '@/lib/storyblok/storyblok-paths';
import { getLatestPublishedPageLinks } from '@/modules/storyblok-content/storyblok-content.service';

// Known pages refresh the list in the background. A path that is not on the list waits for a newer one, so a
// page published a moment ago is not answered with 404, and unknown URLs cost at most one refresh per interval
// (one links request per folder with pages).
const REFRESH_INTERVAL_MS = 60_000;
const MISSING_RECHECK_INTERVAL_MS = 10_000;

const PREVIEW_SEGMENT = 'preview';

// Every route below src/app/[lang]/[currency] outside the [slug] route, except open-research/country-eligibility,
// which only exists while its story is published. Some of the others render a Storyblok story too; without it they
// show the not-found page, but with status 200, because the response is already streaming. A route missing here
// answers 404 in production only, which missing-website-page.test.ts prevents by comparing this with the app folder.
const STATIC_PATH_TAILS = new Set([
	'campaigns',
	'circle',
	'countries',
	'focuses',
	'journal',
	'journal/rss.xml',
	'local-partners',
	'login',
	'programs',
]);
// The newsletter archive, its newsletters and the HTML each one shows in a frame
const NEWSLETTER_ARCHIVE_PATH_REGEX = /^newsletter\/archive(\/[^/]+(\/content)?)?$/;
const PAYBACK_PATH_SEGMENT = 'payback';
const STATIC_FIRST_SEGMENTS = new Set(['auth', 'dashboard', PAYBACK_PATH_SEGMENT, SDG_PATH_SEGMENT, 'survey']);

let publishedPathTails: Set<string> | undefined;
let refreshedAt = 0;
let pendingRefresh: Promise<void> | undefined;

/** True for paths that only render when a published Storyblok page has that path. */
export const isStoryblokPagePath = (pathTail: string) => {
	const segments = pathTail.split('/');

	return (
		pathTail !== '' &&
		// Previews render drafts, which the published links do not list
		segments.at(-1) !== PREVIEW_SEGMENT &&
		!STATIC_PATH_TAILS.has(pathTail) &&
		!NEWSLETTER_ARCHIVE_PATH_REGEX.test(pathTail) &&
		!STATIC_FIRST_SEGMENTS.has(segments[0] ?? '')
	);
};

// Below sdg/ only the pages of the 17 goals exist and below payback/ only those of the two audiences. Any other
// path there would reach a page that can only call notFound() after streaming a 200.
const isUnknownChildPath = (pathTail: string) => {
	const [firstSegment, childSegment, ...rest] = pathTail.split('/');
	if (childSegment === undefined) {
		return false;
	}
	if (firstSegment === SDG_PATH_SEGMENT) {
		return rest.length > 0 || !SDG_SLUG_REGEX.test(childSegment);
	}
	if (firstSegment === PAYBACK_PATH_SEGMENT) {
		return rest.length > 0 || !isPaybackAudience(childSegment);
	}

	return false;
};

const refreshPublishedPathTails = async () => {
	const result = await getLatestPublishedPageLinks();
	const pathTails = result.success ? getPublishedWebsitePathTails(result.data) : undefined;
	// A failed or empty read (E2E fixtures) makes the lookup unavailable. An older list would answer 404 for
	// pages published since.
	publishedPathTails = pathTails && pathTails.size > 0 ? pathTails : undefined;
	refreshedAt = Date.now();
};

const refreshOnce = () => {
	pendingRefresh ??= refreshPublishedPathTails().finally(() => {
		pendingRefresh = undefined;
	});

	return pendingRefresh;
};

/**
 * The page calls notFound() only after the response has started streaming with status 200, so the proxy has to
 * know earlier. Unknown while the list cannot be loaded, which leaves the decision to the page.
 */
export const isMissingWebsitePage = async (pathTail: string, waitUntil: (promise: Promise<unknown>) => void) => {
	// Outside production, unpublished pages render from their draft
	if (process.env.NODE_ENV !== 'production') {
		return false;
	}
	if (isUnknownChildPath(pathTail)) {
		return true;
	}
	if (!isStoryblokPagePath(pathTail)) {
		return false;
	}

	const listAge = Date.now() - refreshedAt;
	if (!publishedPathTails && refreshedAt === 0) {
		await refreshOnce();
	} else if (!publishedPathTails) {
		// Unavailable after a failed read: retry without holding up pages that may well exist
		if (listAge > MISSING_RECHECK_INTERVAL_MS) {
			waitUntil(refreshOnce());
		}
	} else if (publishedPathTails.has(pathTail)) {
		if (listAge > REFRESH_INTERVAL_MS) {
			waitUntil(refreshOnce());
		}
	} else if (listAge > MISSING_RECHECK_INTERVAL_MS) {
		await refreshOnce();
	}

	return publishedPathTails ? !publishedPathTails.has(pathTail) : false;
};
