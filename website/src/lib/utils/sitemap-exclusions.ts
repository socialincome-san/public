import { WEBSITE_PERSON_PATH_SEGMENT, WEBSITE_VOLUNTEER_OPENINGS_PATH } from '@/lib/storyblok/storyblok-paths';

/**
 * Pages that stay published but are never listed in sitemap.xml, in any language or currency. Paths are matched
 * segment by segment after `/{lang}/{currency}/`, so `portal` excludes `/en/usd/portal` but not `/en/usd/portal-guide`.
 * Test pages are the segment `test` or a slug starting with `test-` or `test_`, so real words such as `testimonials`
 * or the German `testament` stay listed.
 */
const SITEMAP_EXCLUDED_SLUGS: ReadonlySet<string> = new Set([
	'true',
	'false',
	'right',
	'wrong',
	'test-raphi',
	'transparencytest',
	'portal',
]);

const TEST_SLUG = 'test';
const TEST_SLUG_PREFIXES = ['test-', 'test_'];

const isTestSlug = (segment: string) =>
	segment === TEST_SLUG || TEST_SLUG_PREFIXES.some((prefix) => segment.startsWith(prefix));

// None of these are indexed
const SITEMAP_EXCLUDED_ROUTES: ReadonlySet<string> = new Set(['login', 'auth', 'dashboard', 'payback']);

export const isExcludedFromSitemap = (pathTail: string): boolean => {
	const segments = pathTail
		.split('/')
		.filter(Boolean)
		.map((segment) => segment.toLowerCase());
	const [firstSegment = ''] = segments;

	if (SITEMAP_EXCLUDED_ROUTES.has(firstSegment)) {
		return true;
	}

	// Person pages and openings are always listed: a name such as "Testa" or a role such as "Test Engineer" is not a
	// test page.
	const isOpening = segments.length === 3 && segments.join('/').startsWith(`${WEBSITE_VOLUNTEER_OPENINGS_PATH}/`);
	if (firstSegment === WEBSITE_PERSON_PATH_SEGMENT || isOpening) {
		return false;
	}

	return segments.some((segment) => SITEMAP_EXCLUDED_SLUGS.has(segment) || isTestSlug(segment));
};
