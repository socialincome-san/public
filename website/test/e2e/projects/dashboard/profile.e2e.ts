import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../test';
import { expectToHaveScreenshot } from '../../utils';

test('dashboard profile: page matches screenshot', async ({ page }) => {
	await page.goto('/en/usd/dashboard/profile');
	await expectToHaveScreenshot(page);
});

test('dashboard profile: saving updates the contributor', async ({ page }) => {
	const updatedFirstName = `Contributor-${Date.now()}`;

	await page.goto('/en/usd/dashboard/profile');
	await page.locator('input[name="firstName"]').fill(updatedFirstName);
	await page.locator('button[type="submit"]').click();

	await expect
		.poll(async () => {
			const contributor = await prisma.contributor.findFirst({
				where: { contact: { email: 'coreh@dashboard.test' } },
				select: { contact: { select: { firstName: true } } },
			});

			return contributor?.contact.firstName ?? null;
		})
		.toBe(updatedFirstName);
});
