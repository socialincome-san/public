import { expectNoA11yViolations } from '../../../a11y';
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

test('admin sent emails: the subject opens the body and its error in a dialog', async ({ page }) => {
	await page.goto('/portal/admin/sent-mails');
	await expect(page.getByText('Welcome to Social Income')).not.toBeVisible();
	const subject = page.getByRole('button', { name: 'Welcome email' });
	await subject.click();
	const dialog = page.getByRole('dialog', { name: 'Welcome email' });
	await expect(dialog.getByText('Welcome to Social Income')).toBeVisible();
	await expect(dialog.getByRole('alert')).toHaveText('550 5.1.1 The email account that you tried to reach does not exist');
	await expectNoA11yViolations(page);
	await page.keyboard.press('Escape');
	await expect(subject).toBeFocused();

	await page.getByRole('button', { name: 'Monthly summary - August 2026' }).click();
	await expect(page.getByRole('dialog', { name: 'Monthly summary - August 2026' })).toBeVisible();
	await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0);
});

test('admin sent emails: filtering by status and sorting by a column header works', async ({ page }) => {
	await page.goto('/portal/admin/sent-mails');
	await page.getByRole('button', { name: 'To', exact: true }).click();
	await expect(page).toHaveURL(/sortBy=toEmail/);
	await expect(page.getByRole('row').nth(1)).toContainText('external@example.com');

	await page.getByTestId('data-table-filters-button').click();
	await page.getByTestId('data-table-filter-sentEmailStatus-trigger').click();
	await page.getByRole('option', { name: 'Delivered' }).click();
	await expect(page.getByText('Monthly summary - August 2026')).toBeVisible();
	await expect(page.getByText('Welcome email')).not.toBeVisible();
});

test('admin sent emails: errors can be searched, filtered, read in a dialog and copied', async ({ page, context }) => {
	await page.goto('/portal/admin/sent-mails?page=1&pageSize=10&search=tried%20to%20reach');
	const error = page.getByRole('button', { name: '550 5.1.1 The email account' });
	await expect(error).toBeVisible();
	await expect(page.getByText('Monthly summary - August 2026')).not.toBeVisible();
	await error.click();
	const dialog = page.getByRole('dialog', { name: 'Error' });
	await expect(dialog.getByText('550 5.1.1 The email account')).toBeVisible();
	await expectNoA11yViolations(page);
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await dialog.getByRole('button', { name: 'Copy error' }).click();
	await expect(dialog.getByRole('button', { name: 'Error copied' })).toBeVisible();
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
		'550 5.1.1 The email account that you tried to reach does not exist',
	);
	await page.keyboard.press('Escape');
	await expect(error).toBeFocused();

	await page.goto('/portal/admin/sent-mails');
	await page.getByTestId('data-table-filters-button').click();
	await page.getByTestId('data-table-filter-sentEmailError-trigger').click();
	await page.getByRole('option', { name: 'Has error' }).click();
	await expect(page.getByText('Monthly summary - August 2026')).not.toBeVisible();
	await expect(page.getByText('Welcome email')).toBeVisible();
});
