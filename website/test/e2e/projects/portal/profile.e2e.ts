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

test('portal profile: an admin edits a member from the organization page', async ({ page, form }) => {
	const { activeOrganizationId } = await prisma.user.findFirstOrThrow({
		where: { contact: { email: 'power@portal.test' } },
		select: { activeOrganizationId: true },
	});
	const member = await prisma.user.findFirstOrThrow({
		where: {
			organizationAccesses: { some: { organizationId: activeOrganizationId ?? undefined } },
			contact: { email: { not: 'power@portal.test' } },
		},
		orderBy: { id: 'asc' },
		select: { id: true, contact: { select: { email: true, lastName: true } } },
	});
	const email = member.contact.email ?? '';

	await page.goto(`/portal/profile/organization?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await page.getByRole('cell', { name: email, exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`userId=${member.id}`));
	await form.fill({ firstName: 'Renamed' });
	await form.save();

	await expect(page.getByRole('cell', { name: `Renamed ${member.contact.lastName}`, exact: true })).toBeVisible();
});
