import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('program recipients: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/programs/program-si-core-sl/recipients?sortBy=recipient&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});
