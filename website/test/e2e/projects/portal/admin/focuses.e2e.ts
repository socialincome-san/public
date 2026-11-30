import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

const addFocus = async (page: Page) => {
	await page.goto('/portal/admin/focuses');
	await clickDataTableActionItem(page, 'data-table-action-item-add-focus');
};

test('admin focuses: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/focuses?sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin focuses: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/focuses?page=1&pageSize=10&sortBy=name&sortDirection=asc&search=poverty');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin focuses: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/focuses?page=1&pageSize=10&sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin focuses: adding a focus saves it', async ({ page, form }) => {
	const name = `e2e-focus-${Date.now()}`;

	await addFocus(page);
	await form.fill({ name, slug: name });
	await form.save();

	const created = await prisma.focus.findUniqueOrThrow({ where: { name }, select: { name: true, slug: true } });
	expect(created).toEqual({ name, slug: name });
});

test('admin focuses: a name in use is rejected', async ({ page, form }) => {
	const existing = await prisma.focus.findFirstOrThrow({ orderBy: { name: 'asc' }, select: { name: true } });

	await addFocus(page);
	await form.fill({ name: existing.name, slug: `e2e-duplicate-focus-${Date.now()}` });

	await form.saveExpectingError('A focus with this name already exists.');
});

test('admin focuses: editing a focus saves it', async ({ page, form }) => {
	const unique = Date.now();
	const initialName = `e2e-focus-initial-${unique}`;
	const updatedName = `e2e-focus-updated-${unique}`;
	const created = await prisma.focus.create({ data: { name: initialName, slug: initialName }, select: { id: true } });

	await page.goto(`/portal/admin/focuses?page=1&pageSize=10&search=${encodeURIComponent(initialName)}`);
	const row = page
		.getByTestId('data-table')
		.getByRole('row')
		.filter({ has: page.getByRole('cell', { name: initialName }) })
		.first();
	await expect(row).toBeVisible();
	await row.click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();

	await form.fill({ name: updatedName, slug: updatedName });
	await form.save();

	const updated = await prisma.focus.findUniqueOrThrow({ where: { id: created.id }, select: { name: true, slug: true } });
	expect(updated).toEqual({ name: updatedName, slug: updatedName });
});

test('admin focuses: a focus in use cannot be deleted', async ({ page }) => {
	await page.goto('/portal/admin/focuses?page=1&pageSize=10&search=poverty');
	await page.getByRole('cell', { name: 'poverty' }).first().click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();
	await page.getByRole('button', { name: 'Delete' }).click();
	await page.getByRole('button', { name: 'Delete permanently' }).click();

	await expect(page.getByText('Cannot delete focus because it is still in use')).toBeVisible();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();
});
