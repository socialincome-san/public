import { test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('partner space not found: page matches screenshot', async ({ page }) => {
	await page.goto('/partner-space/does-not-exist');
	await expectToHaveScreenshot(page);
});
