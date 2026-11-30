import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

const addProvider = async (page: Page) => {
	await page.goto('/portal/admin/mobile-money-providers');
	await clickDataTableActionItem(page, 'data-table-action-item-add-provider');
};

test('admin mobile money providers: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/mobile-money-providers?sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin mobile money providers: search from the URL matches screenshot', async ({ page }) => {
	await page.goto(
		'/portal/admin/mobile-money-providers?page=1&pageSize=10&sortBy=name&sortDirection=asc&search=mobile-money-provider-id-1',
	);
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin mobile money providers: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/mobile-money-providers?page=1&pageSize=10&sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin mobile money providers: adding a provider saves it', async ({ page, form }) => {
	const name = `e2e-mobile-money-provider-${Date.now()}`;

	await addProvider(page);
	await form.fill({ name });
	await form.select('payoutProcess', 'Orange Money CSV upload');
	await form.save();

	const created = await prisma.mobileMoneyProvider.findUniqueOrThrow({
		where: { name },
		select: { name: true, payoutProcess: true },
	});
	expect(created).toEqual({ name, payoutProcess: 'orange_money_csv' });
});

test('admin mobile money providers: a name in use is rejected', async ({ page, form }) => {
	const existing = await prisma.mobileMoneyProvider.findFirstOrThrow({
		orderBy: { name: 'asc' },
		select: { name: true },
	});

	await addProvider(page);
	await form.fill({ name: existing.name });

	await form.saveExpectingError('A mobile money provider with this name already exists.');
});

test('admin mobile money providers: editing a provider saves it', async ({ page, form }) => {
	const unique = Date.now();
	const initialName = `e2e-mobile-money-provider-initial-${unique}`;
	const updatedName = `e2e-mobile-money-provider-updated-${unique}`;
	const created = await prisma.mobileMoneyProvider.create({ data: { name: initialName }, select: { id: true } });

	await page.goto(`/portal/admin/mobile-money-providers?page=1&pageSize=10&search=${encodeURIComponent(initialName)}`);
	const row = page
		.getByTestId('data-table')
		.getByRole('row')
		.filter({ has: page.getByRole('cell', { name: initialName }) })
		.first();
	await expect(row).toBeVisible();
	await row.click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();

	await form.fill({ name: updatedName });
	await form.select('payoutProcess', 'Orange Money CSV upload');
	await form.save();

	const updated = await prisma.mobileMoneyProvider.findUniqueOrThrow({
		where: { id: created.id },
		select: { name: true, payoutProcess: true },
	});
	expect(updated).toEqual({ name: updatedName, payoutProcess: 'orange_money_csv' });
});
