import { prisma } from '@/lib/database/prisma';
import { expectNoA11yViolations } from '../../../a11y';
import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

test('management recipients: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/management/recipients?sortBy=recipient&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('management recipients: column headers sort the table', async ({ page }) => {
	await page.goto('/portal/management/recipients');
	await expect(page.getByTestId('data-table')).toBeVisible();

	const recipientHeader = page.getByRole('columnheader').getByRole('button', { name: 'Recipient', exact: true });
	await recipientHeader.click();
	await expect(page).toHaveURL(/sortBy=recipient&sortDirection=asc/);

	await recipientHeader.click();
	await expect(page).toHaveURL(/sortBy=recipient&sortDirection=desc/);
});

test('management recipients: bulk edit sets the start date of future recipients and undoes it', async ({ page }) => {
	const future = await prisma.recipient.findFirstOrThrow({
		where: { contact: { firstName: 'recipient_sl_core_active' } },
		select: { id: true },
	});
	await prisma.recipient.update({ where: { id: future.id }, data: { startDate: null } });
	const suspended = await prisma.recipient.findUniqueOrThrow({
		where: { id: 'recipient-core-sl-suspended' },
		select: { id: true, startDate: true },
	});
	const findStartDates = async () => {
		const recipients = await prisma.recipient.findMany({
			where: { id: { in: [future.id, suspended.id] } },
			select: { id: true, startDate: true },
		});

		return Object.fromEntries(recipients.map(({ id, startDate }) => [id, startDate?.toISOString() ?? null]));
	};
	const before = await findStartDates();

	await page.goto('/portal/management/recipients?page=1&pageSize=50&search=recipient_sl_core');
	await page.getByRole('checkbox', { name: 'Select recipient_sl_core_active' }).click();
	await page.getByRole('checkbox', { name: 'Select recipient_sl_core_suspended' }).click();
	await page.getByRole('button', { name: 'Set start date' }).click();

	const dialog = page.getByRole('dialog', { name: 'Set start date' });
	await expect(dialog.getByRole('status')).toContainText('1 recipient will be skipped');
	await expectNoA11yViolations(page);
	await dialog.getByTestId('date-picker-button').click();
	await page.getByLabel('Choose the Year').selectOption('2030');
	await page.getByLabel('Choose the Month').selectOption('2');
	await page.getByRole('button', { name: 'Tuesday, March 12th,' }).click();
	await dialog.getByRole('button', { name: 'Apply to 1 recipient' }).click();

	const confirmation = page.getByRole('status').filter({ hasText: 'Start date set to 12.03.2030 for 1 recipient' });
	await expect(confirmation).toBeVisible();
	expect(await findStartDates()).toEqual({ ...before, [future.id]: '2030-03-12T12:00:00.000Z' });

	await confirmation.getByRole('button', { name: 'Undo' }).click();
	await expect.poll(findStartDates).toEqual(before);
});
