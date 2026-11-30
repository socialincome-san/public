/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { expect, test } from '../../test';

test.use({ seed: false });

test('mobile app api: OpenAPI JSON matches snapshot', async ({ page }) => {
	const response = await page.goto('/openapi.json');
	expect(response?.ok()).toBeTruthy();

	const text = await response!.text();
	const json = JSON.parse(text);

	const serialized = JSON.stringify(json, null, 2);

	expect(serialized).toMatchSnapshot();
});
