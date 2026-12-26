import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('admin exchange rates: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin exchange rates: search sets the URL and matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-search-input').fill('exchange-rate-historical-1200');
	await expect(page).toHaveURL(/search=exchange-rate-historical-1200/);
	await expect(page.getByTestId('data-table-pagination-range')).toContainText('1-1 of 1');
	await expectToHaveScreenshot(page);
});

test('admin exchange rates: filter sets the URL and matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-filters-button').click();
	await page.getByTestId('data-table-filter-currency-trigger').click();
	await page.getByRole('option', { name: 'USD' }).click();

	await expect(page).toHaveURL(/currency=USD/);
	await expectToHaveScreenshot(page);
});

test('admin exchange rates: search and filter together set the URL and match screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-search-input').fill('exchange-rate-historical-12');
	await page.getByTestId('data-table-filters-button').click();
	await page.getByTestId('data-table-filter-currency-trigger').click();
	await page.getByRole('option', { name: 'CHF' }).click();

	await expect(page).toHaveURL(/search=exchange-rate-historical-12/);
	await expect(page).toHaveURL(/currency=CHF/);
	await expectToHaveScreenshot(page);
});

test('admin exchange rates: pagination sets the URL and matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-page-size-trigger').click();
	await page.getByRole('option', { name: '100', exact: true }).click();
	await expect(page).toHaveURL(/(?:[?&])pageSize=100(?:&|$)/);

	await expect(page.getByTestId('data-table-pagination-range')).toContainText('1-100 of');
	await expect(page.getByTestId('data-table-pagination-next')).toBeEnabled();

	await Promise.all([page.waitForURL(/(?:[?&])page=2(?:&|$)/), page.getByTestId('data-table-pagination-next').click()]);
	await expect(page.getByTestId('data-table-pagination-range')).toContainText('101-200 of 3006');
	await expectToHaveScreenshot(page);

	await Promise.all([page.waitForURL(/(?:[?&])page=1(?:&|$)/), page.getByTestId('data-table-pagination-previous').click()]);
	await expect(page.getByTestId('data-table-pagination-range')).toContainText('1-100 of');
});

test('admin exchange rates: hiding a column matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	const toolbar = page.getByTestId('data-table-toolbar');

	await expect(page.getByRole('columnheader', { name: 'Rate' })).toBeVisible();
	await toolbar.getByTestId('data-table-columns-button').click();
	await expect(page.getByText('Visible columns')).toBeVisible();
	await page.getByTestId('data-table-column-rate-toggle').click({ force: true });
	await expect(page.getByRole('columnheader', { name: 'Rate' })).toHaveCount(0);
	await expectToHaveScreenshot(page);

	// The menu stays open after a toggle; clicking the button again would close it
	await page.keyboard.press('Escape');
	await expect(page.getByText('Visible columns')).toBeHidden();
	await toolbar.getByTestId('data-table-columns-button').click();
	await expect(page.getByText('Visible columns')).toBeVisible();
	await page.getByTestId('data-table-column-rate-toggle').click({ force: true });
	await expect(page.getByRole('columnheader', { name: 'Rate' })).toBeVisible();
});

test('admin exchange rates: a search without matches keeps the URL and matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?sortBy=timestamp&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-search-input').fill('exchange-rate-does-not-exist');
	await expect(page).toHaveURL(/search=exchange-rate-does-not-exist/);
	await expect(page.getByText('No exchange rates found')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin exchange rates: a page past the end leads back to the last page', async ({ page }) => {
	await page.goto('/portal/admin/exchange-rates?page=9999&pageSize=1000');
	await expect(page.getByTestId('data-table-pagination-range')).toContainText('0-0 of 3006');
	await expect(page.getByTestId('data-table-pagination-next')).toBeDisabled();

	await page.getByTestId('data-table-pagination-previous').click();
	await expect(page.getByTestId('data-table-pagination-range')).toContainText('3001-3006 of 3006');
});
