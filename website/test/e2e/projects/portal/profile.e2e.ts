import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../utils';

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

test('portal profile: an admin edits a member from the organization page', async ({ page, form, firebase }) => {
	const email = `e2e.organization.member.${Date.now()}@example.com`;
	await firebase.claim({ email });

	await page.goto('/portal/admin/users');
	await clickDataTableActionItem(page, 'data-table-action-item-add-user');
	await form.fill({ firstName: 'Organization', lastName: 'Member', email });
	await form.select('role', 'user');
	await form.selectMany('organizations', ['Social Income SL']);
	await form.save();
	const { id } = await prisma.user.findFirstOrThrow({ where: { contact: { email } }, select: { id: true } });

	await page.goto(`/portal/profile/organization?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await page.getByRole('cell', { name: email, exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`userId=${id}`));
	await form.fill({ firstName: 'Renamed' });
	await form.save();

	await expect(page.getByRole('cell', { name: 'Renamed Member', exact: true })).toBeVisible();
	const { contact } = await prisma.user.findUniqueOrThrow({
		where: { id },
		select: { contact: { select: { firstName: true } } },
	});
	expect(contact.firstName).toBe('Renamed');
});
