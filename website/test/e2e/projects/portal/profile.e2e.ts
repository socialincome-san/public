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
