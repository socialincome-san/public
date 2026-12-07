import { expect, test } from '../../test';

test.use({ seed: false });

test('website program: renders one JSON-LD block with the canonical url', async ({ page }) => {
	// The map images need a Mapbox token, which the e2e stack does not have.
	await page.route('**/api/mapbox-static*', (route) => route.fulfill({ status: 204 }));
	await page.goto('/en/chf/programs/sierra-leone-core-program');

	const blocks = page.locator('script[type="application/ld+json"]');
	await expect(blocks).toHaveCount(1);

	const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
	const structuredData: unknown = JSON.parse((await blocks.textContent()) ?? '');

	expect(canonical).toBe('https://www.socialincome.org/en/usd/programs/sierra-leone-core-program');
	expect(structuredData).toEqual({
		'@context': 'https://schema.org',
		'@type': 'WebPage',
		url: canonical,
		name: 'Sierra Leone Unconditional',
		description: 'E2E fixture for the Sierra Leone core program public page.',
		inLanguage: 'en',
		publisher: { '@id': 'https://www.socialincome.org/#organization' },
	});
});
