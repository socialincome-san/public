import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('program finances: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/programs/program-si-core-sl/finances?sortBy=period&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('program finances: the legacy payout forecast URL redirects here', async ({ page }) => {
	await page.goto('/portal/programs/program-si-core-sl/payout-forecast?sortBy=period&sortDirection=asc');

	await expect(page).toHaveURL(/\/portal\/programs\/program-si-core-sl\/finances\?sortBy=period&sortDirection=asc/);
	await expect(page.getByTestId('data-table')).toBeVisible();
});
