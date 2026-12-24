import type { Page } from '@playwright/test';
import { expect, test } from '../../../test';

// The admin tables share one data table: search and sorting come from the URL. Checked by content instead of a
// screenshot per table, so a broken search or sort fails even where CI would just rewrite the screenshot.
const TABLES: { path: string; search: string; sort?: { by: string; column: string } }[] = [
	{ path: '/portal/admin/users', search: 'power@portal.test', sort: { by: 'email', column: 'Email' } },
	{ path: '/portal/admin/organizations', search: 'Somaha', sort: { by: 'name', column: 'Name' } },
	{ path: '/portal/admin/local-partners', search: 'SL Operations', sort: { by: 'name', column: 'Name' } },
	{ path: '/portal/admin/countries', search: 'Liberia', sort: { by: 'name', column: 'Name' } },
	{ path: '/portal/admin/focuses', search: 'poverty', sort: { by: 'name', column: 'Name' } },
	{ path: '/portal/admin/mobile-money-providers', search: 'Orange', sort: { by: 'name', column: 'Name' } },
	{ path: '/portal/admin/expenses', search: 'Somaha', sort: { by: 'amountChf', column: 'Amount' } },
];

// Amounts sort by number ("CHF 900.00" before "CHF 1'400.00")
const collator = new Intl.Collator('en', { numeric: true });
const sortKey = (value: string) => value.replace(/(\d)['’,](?=\d{3})/g, '$1');

const rows = (page: Page) => page.getByTestId('data-table').filter({ visible: true }).locator('tbody tr');

const columnValues = async (page: Page, path: string, query: string, column: string) => {
	await page.goto(`${path}?page=1&pageSize=50&${query}`);
	const table = page.getByTestId('data-table').filter({ visible: true });
	await expect(table).toBeVisible();

	const headers = (await table.getByRole('columnheader').allInnerTexts()).map((header) => header.trim());
	const index = headers.indexOf(column);
	expect(index, `column "${column}" in ${headers.join(', ')}`).toBeGreaterThanOrEqual(0);

	return rows(page).evaluateAll(
		(elements, cell) => elements.map((row) => row.children[cell]?.textContent?.trim() ?? ''),
		index,
	);
};

for (const { path, search, sort } of TABLES) {
	test(`admin tables: ${path} filters by the search in the URL`, async ({ page }) => {
		await page.goto(`${path}?page=1&pageSize=50`);
		await expect(rows(page).first()).toBeVisible();
		const total = await rows(page).count();

		await page.goto(`${path}?page=1&pageSize=50&search=${encodeURIComponent(search)}`);
		await expect(rows(page).first()).toContainText(search, { ignoreCase: true });
		for (const row of await rows(page).all()) {
			await expect(row).toContainText(search, { ignoreCase: true });
		}
		expect(await rows(page).count()).toBeLessThan(total);
	});

	if (sort) {
		test(`admin tables: ${path} sorts by ${sort.by} from the URL`, async ({ page }) => {
			const ascending = await columnValues(page, path, `sortBy=${sort.by}&sortDirection=asc`, sort.column);
			await expect(page.getByRole('columnheader', { name: sort.column, exact: true })).toHaveAttribute(
				'aria-sort',
				'ascending',
			);
			const descending = await columnValues(page, path, `sortBy=${sort.by}&sortDirection=desc`, sort.column);
			await expect(page.getByRole('columnheader', { name: sort.column, exact: true })).toHaveAttribute(
				'aria-sort',
				'descending',
			);

			expect(ascending.length).toBeGreaterThan(1);
			expect(ascending).toEqual(ascending.toSorted((a, b) => collator.compare(sortKey(a), sortKey(b))));
			expect(descending).toEqual([...ascending].reverse());
		});
	}
}
