import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('admin sent emails: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/sent-mails');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin sent emails: search filters the rows', async ({ page }) => {
	await page.goto('/portal/admin/sent-mails?page=1&pageSize=10&search=external@example.com');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByText('Welcome email')).toBeVisible();
	await expect(page.getByText('Monthly summary - August 2026')).not.toBeVisible();
});

test('admin sent emails: sorting by sent date works', async ({ page }) => {
	await page.goto('/portal/admin/sent-mails?page=1&pageSize=10&sortBy=sentAt&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByText('Welcome email')).toBeVisible();
});
