import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('partner space profile: page matches screenshot', async ({ page }) => {
	await page.goto('/partner-space/profile');
	await expectToHaveScreenshot(page);
});

test('partner space profile: saving updates the local partner contact', async ({ page }) => {
	const updatedFirstName = `Partner-${Date.now()}`;

	await page.goto('/partner-space/profile');
	await page.locator('input[name="firstName"]').fill(updatedFirstName);
	await page.locator('button[type="submit"]').click();

	await expect
		.poll(async () => {
			const localPartner = await prisma.localPartner.findFirst({
				where: { contact: { email: 'sl@partner.test' } },
				select: { contact: { select: { firstName: true } } },
			});

			return localPartner?.contact.firstName ?? null;
		})
		.toBe(updatedFirstName);
});
