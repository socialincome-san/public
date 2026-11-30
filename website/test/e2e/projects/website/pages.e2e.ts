import { gotoAndSettle, readRoutes } from '@smartive/utils/testing/playwright';
import { expect, test } from '../../test';

// Every page of the sitemap renders without browser errors (the smoke fixture of ../../test). The routes come from
// the global setup, which reads the sitemap of the started website with the Storyblok fixtures.
for (const route of readRoutes()) {
	test(`page ${route}`, async ({ page }) => {
		const response = await gotoAndSettle(page, route);

		expect(response?.status()).toBe(200);
	});
}
