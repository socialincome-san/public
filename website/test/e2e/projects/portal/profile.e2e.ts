import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('portal profile: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/profile/account');
	await expectToHaveScreenshot(page);
});

test('portal profile: saving updates the user', async ({ page }) => {
	const updatedFirstName = `Portal-${Date.now()}`;

	await page.goto('/portal/profile/account');
	await page.locator('input[name="firstName"]').fill(updatedFirstName);
	await page.locator('button[type="submit"]').click();

	await expect
		.poll(async () => {
			const user = await prisma.user.findFirst({
				where: { contact: { email: 'power@portal.test' } },
				select: { contact: { select: { firstName: true } } },
			});

			return user?.contact.firstName ?? null;
		})
		.toBe(updatedFirstName);
});

test('portal profile: organization page matches screenshot', async ({ page }) => {
	await page.goto('/portal/profile/organization?sortBy=member&sortDirection=asc');
	await expectToHaveScreenshot(page);
});

test('portal profile: rows per page preference applies to tables', async ({ page }) => {
	const userWhere = { contact: { email: 'power@portal.test' } };

	try {
		await page.goto('/portal/profile/account');
		await page.getByRole('combobox', { name: 'Rows per page in tables' }).click();
		await page.getByRole('option', { name: '50', exact: true }).click();
		await page.locator('button[type="submit"]').click();
		await expect
			.poll(async () => (await prisma.user.findFirst({ where: userWhere, select: { tablePageSize: true } }))?.tablePageSize)
			.toBe(50);

		await page.goto('/portal/admin/exchange-rates');
		await expect(page.getByTestId('data-table-pagination-range')).toContainText('1-50 of');

		// The page number goes into the URL together with its page size, so the link shows the same rows to everyone
		await page.getByTestId('data-table-pagination-next').click();
		await expect(page.getByTestId('data-table-pagination-range')).toContainText('51-100 of');
		await expect(page).toHaveURL(/[?&]pageSize=50(&|$)/);

		// A choice in the table still wins
		await page.goto('/portal/admin/exchange-rates?pageSize=10');
		await expect(page.getByTestId('data-table-pagination-range')).toContainText('1-10 of');
	} finally {
		await prisma.user.updateMany({ where: userWhere, data: { tablePageSize: 10 } });
	}
});
