import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('management donation certificates: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/management/donation-certificates?sortBy=year&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});
