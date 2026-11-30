import { ExpenseType } from '@/generated/prisma/enums';
import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

type ExpenseValues = { type: ExpenseType; year: number; amountChf: number; organization: string };

const firstOrganizations = (take: number) =>
	prisma.organization.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true }, take });

const fillExpense = async (form: Form, expense: ExpenseValues) => {
	await form.select('type', expense.type);
	await form.fill({ year: `${expense.year}`, amountChf: `${expense.amountChf}` });
	await form.select('organization', expense.organization);
};

const addExpense = async (page: Page, form: Form, expense: ExpenseValues) => {
	await page.goto('/portal/admin/expenses');
	await clickDataTableActionItem(page, 'data-table-action-item-add-expense');
	await fillExpense(form, expense);
};

const openExpenseByYear = async (page: Page, year: number) => {
	await page.goto(`/portal/admin/expenses?page=1&pageSize=10&search=${year}`);
	const row = page
		.getByTestId('data-table')
		.getByRole('row')
		.filter({ has: page.getByRole('cell', { name: `${year}` }) })
		.first();
	// The dialog opens once the URL update commits, so wait for it; click again only if a click got lost
	const form = page.getByTestId('dynamic-form');
	await expect(async () => {
		if (!(await form.isVisible())) {
			await row.click();
		}
		await expect(form).toBeVisible({ timeout: 2_000 });
	}).toPass();
};

const findExpense = async (where: { id: string } | (Omit<ExpenseValues, 'organization'> & { organizationId: string })) => {
	const expense = await prisma.expense.findFirstOrThrow({
		where,
		select: { type: true, year: true, amountChf: true, organizationId: true },
	});

	return { ...expense, amountChf: Number(expense.amountChf) };
};

test('admin expenses: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/expenses?sortBy=id&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin expenses: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/expenses?page=1&pageSize=10&sortBy=id&sortDirection=asc&search=expense-2');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin expenses: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/expenses?page=1&pageSize=10&sortBy=amountChf&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin expenses: adding an expense saves it', async ({ page, form }) => {
	const [organization] = await firstOrganizations(1);
	const values = { type: ExpenseType.staff, year: 2099, amountChf: Number(`1${String(Date.now()).slice(-5)}`) };

	await addExpense(page, form, { ...values, organization: organization.name });
	await form.save();

	expect(await findExpense({ ...values, organizationId: organization.id })).toEqual({
		...values,
		organizationId: organization.id,
	});
});

test('admin expenses: a negative amount is rejected', async ({ page, form }) => {
	const [organization] = await firstOrganizations(1);

	await addExpense(page, form, {
		type: ExpenseType.staff,
		year: 2099,
		amountChf: -1,
		organization: organization.name,
	});

	await form.saveExpectingError('Amount CHF must be zero or greater.');
});

test('admin expenses: editing an expense saves it', async ({ page, form }) => {
	const [initialOrganization, updatedOrganization] = await firstOrganizations(2);
	const unique = String(Date.now()).slice(-5);
	const created = await prisma.expense.create({
		data: {
			type: ExpenseType.staff,
			year: 2098,
			amountChf: Number(`2${unique}`),
			organizationId: initialOrganization.id,
		},
		select: { id: true },
	});
	const updated = { type: ExpenseType.administrative, year: 2097, amountChf: Number(`3${unique}`) };

	await openExpenseByYear(page, 2098);
	await fillExpense(form, { ...updated, organization: updatedOrganization.name });
	await form.save();

	expect(await findExpense({ id: created.id })).toEqual({ ...updated, organizationId: updatedOrganization.id });
});
