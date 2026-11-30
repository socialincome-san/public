import { expect, test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('partner space recipients: page matches screenshot', async ({ page }) => {
	await page.goto('/partner-space/recipients?sortBy=recipient&sortDirection=asc');
	await expect(page.getByTestId('data-table').filter({ visible: true })).toBeVisible();
	await expectToHaveScreenshot(page);
});
