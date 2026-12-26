import { PayoutStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem } from '../../../utils';

const selectAnyPaymentDate = async (page: Page, form: Form) => {
	await form.field('paymentAt').locator('button').click();
	await page.locator('[role="grid"] button:not([disabled])').first().click();
};

test('delivery payouts: adding a payout manually saves it', async ({ page, form }) => {
	const amount = 77.7;
	const phoneNumber = `+23277${String(Date.now()).slice(-6)}`;

	await page.goto('/portal/delivery/payouts');
	await clickDataTableActionItem(page, 'data-table-action-item-add-manually');
	await form.select('recipientId');
	await form.fill({ amount: `${amount}` });
	await form.select('currency', 'USD');
	await form.fill({ phoneNumber });
	await selectAnyPaymentDate(page, form);
	await form.select('status', 'confirmed');
	await form.save();

	await prisma.payout.findFirstOrThrow({
		where: { amount, currency: 'USD', phoneNumber, status: PayoutStatus.confirmed },
		select: { id: true },
	});
});

test('delivery payouts: editing a payout saves it', async ({ page, form }) => {
	const firstName = `Payout-${Date.now()}`;
	const program = await prisma.program.findFirstOrThrow({
		where: { programAccesses: { some: { permission: 'operator' } } },
		select: { id: true },
	});
	const localPartner = await prisma.localPartner.findFirstOrThrow({ select: { id: true } });
	const payout = await prisma.payout.create({
		data: {
			recipient: {
				create: {
					program: { connect: { id: program.id } },
					localPartner: { connect: { id: localPartner.id } },
					contact: { create: { firstName, lastName: 'Editor', email: `payout.editor.${Date.now()}@example.com` } },
				},
			},
			amount: 50,
			currency: 'USD',
			status: 'confirmed',
			paymentAt: new Date(),
		},
		select: { id: true },
	});

	await page.goto(`/portal/delivery/payouts?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	await page.locator('tbody tr').first().locator('td').first().click();
	await form.fill({ amount: '123.4' });
	await form.select('status', 'paid');
	await form.save();

	const updated = await prisma.payout.findUniqueOrThrow({
		where: { id: payout.id },
		select: { amount: true, status: true },
	});
	expect({ amount: Number(updated.amount), status: updated.status }).toEqual({ amount: 123.4, status: 'paid' });
});
