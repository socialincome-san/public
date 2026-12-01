import { isExcludedFromSitemap } from './sitemap-exclusions';

describe('isExcludedFromSitemap', () => {
	it.each(['true', 'false', 'right', 'wrong', 'test-raphi', 'transparencytest', 'portal'])(
		'excludes the configured slug %s, also deeper in the path',
		(slug) => {
			expect(isExcludedFromSitemap(slug)).toBe(true);
			expect(isExcludedFromSitemap(`journal/${slug}`)).toBe(true);
		},
	);

	it.each(['test', 'test-landing', 'testing/page', 'programs/test-program', 'Test-Page'])(
		'excludes any slug starting with test (%s)',
		(pathTail) => {
			expect(isExcludedFromSitemap(pathTail)).toBe(true);
		},
	);

	it.each(['login', 'auth', 'auth/sign-in', 'dashboard', 'dashboard/contributions'])(
		'excludes the sign-in and account route %s',
		(pathTail) => {
			expect(isExcludedFromSitemap(pathTail)).toBe(true);
		},
	);

	it.each(['', 'about', 'portal-guide', 'journal/truth', 'programs/contest', 'person/jane', 'person/testa-maria'])(
		'keeps %s',
		(pathTail) => {
			expect(isExcludedFromSitemap(pathTail)).toBe(false);
		},
	);
});
