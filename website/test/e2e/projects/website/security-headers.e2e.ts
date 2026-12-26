import { expect, test } from '../../test';

test.use({ seed: false });

const SECURITY_HEADER_NAMES = [
	'content-security-policy',
	'x-content-type-options',
	'referrer-policy',
	'permissions-policy',
] as const;

test('website security headers: match snapshot', async ({ page }) => {
	const response = await page.goto('/en/chf');

	if (!response) {
		throw new Error('Expected a response from /en/chf');
	}

	expect(response.ok()).toBeTruthy();

	const headers = response.headers();
	const securityHeaders = Object.fromEntries(SECURITY_HEADER_NAMES.map((name) => [name, headers[name] ?? null]));

	expect(JSON.stringify(securityHeaders, null, 2)).toMatchSnapshot();
});
