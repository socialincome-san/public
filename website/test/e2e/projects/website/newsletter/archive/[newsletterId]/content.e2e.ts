import { expect, test } from '../../../../../test';

test.use({ seed: false });

test('archived newsletter: its own policy replaces the website policy and leaves no merge fields', async ({ request }) => {
	const response = await request.get('/en/usd/newsletter/archive/2026-10/content');
	const policy = response.headers()['content-security-policy'];

	expect(response.ok()).toBeTruthy();
	expect(policy).toContain("default-src 'none'");
	expect(policy).toContain('img-src https: data:');
	expect(await response.text()).not.toContain('{{');
});
