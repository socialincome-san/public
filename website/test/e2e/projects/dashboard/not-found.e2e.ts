import { test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('dashboard not found: page matches screenshot', async ({ page }) => {
	await page.goto('/en/usd/dashboard/does-not-exist');
	await expectToHaveScreenshot(page);
});
