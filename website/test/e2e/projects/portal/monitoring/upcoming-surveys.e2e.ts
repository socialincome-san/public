import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('monitoring upcoming surveys: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/monitoring/upcoming-surveys?sortBy=dueAt&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});
