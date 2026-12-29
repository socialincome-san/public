import { isExcludedFromSitemap } from './sitemap-exclusions';

describe('isExcludedFromSitemap', () => {
	it.each(['true', 'false', 'right', 'wrong', 'test-raphi', 'transparencytest', 'portal'])(
		'excludes the configured slug %s, also deeper in the path',
		(slug) => {
			expect(isExcludedFromSitemap(slug)).toBe(true);
			expect(isExcludedFromSitemap(`journal/${slug}`)).toBe(true);
		},
	);

	it.each([
		'test',
		'test-landing',
		'test_landing',
		'test/page',
		'programs/test-program',
		'Test-Page',
		'volunteering/openings/test-engineer/draft',
	])('excludes the test slug or a slug starting with test- or test_ (%s)', (pathTail) => {
		expect(isExcludedFromSitemap(pathTail)).toBe(true);
	});

	it.each(['login', 'auth', 'auth/sign-in', 'dashboard', 'dashboard/contributions', 'payback'])(
		'excludes the route %s, which is not indexed',
		(pathTail) => {
			expect(isExcludedFromSitemap(pathTail)).toBe(true);
		},
	);

	it.each([
		'',
		'about',
		'portal-guide',
		'journal/truth',
		'programs/contest',
		'testimonials',
		'journal/testimonials',
		'testament',
		'testing/page',
		'contest-test',
		'person/jane',
		'person/testa-maria',
		'volunteering/openings/test-engineer',
	])('keeps %s', (pathTail) => {
		expect(isExcludedFromSitemap(pathTail)).toBe(false);
	});
});
