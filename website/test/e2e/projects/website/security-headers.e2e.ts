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

test('archived newsletter: its own policy replaces the website policy and leaves no merge fields', async ({ request }) => {
	const response = await request.get('/en/usd/newsletter/archive/2026-10/content');
	const policy = response.headers()['content-security-policy'];

	expect(response.ok()).toBeTruthy();
	expect(policy).toContain("default-src 'none'");
	expect(policy).toContain('img-src https: data:');
	expect(await response.text()).not.toContain('{{');
});
