import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('admin emails: catalog matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/emails');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByRole('cell', { name: 'Monthly summary', exact: true })).toBeVisible();
	await expect(page.getByRole('cell', { name: 'Donor welcome 1', exact: true })).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin emails: a live email shows its preview and log', async ({ page }) => {
	await page.goto('/portal/admin/emails');
	await page.getByRole('cell', { name: 'Monthly summary', exact: true }).click();

	await expect(page).toHaveURL('/portal/admin/emails/monthly-summary');
	await expect(page.getByText('Preview with sample data')).toBeVisible();
	await expect(page.getByText('Monthly summary — October 2026')).toBeVisible();
	await expect(page.getByRole('cell', { name: 'Monthly summary - August 2026' })).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin emails: a planned email has no preview yet', async ({ page }) => {
	await page.goto('/portal/admin/emails/donation-thank-you');
	await expect(page.getByText('Not built yet.')).toBeVisible();
});

test('admin emails: an unknown email is not found', async ({ page }) => {
	await page.goto('/portal/admin/emails/does-not-exist');
	await expect(page.getByText('Email not found')).toBeVisible();
});
