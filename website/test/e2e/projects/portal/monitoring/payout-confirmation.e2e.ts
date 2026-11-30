import { expect, test } from '../../../test';

test('monitoring payout confirmation: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/monitoring/payout-confirmation?sortBy=paymentAt&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page).toHaveScreenshot({
		fullPage: true,
		mask: [page.getByTestId('date-cell')],
	});
});
