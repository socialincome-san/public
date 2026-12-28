import { Currency, PayoutInterval, PayoutStatus, ProgramPermission } from '@/generated/prisma/enums';
import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import { expectNoA11yViolations } from '../../../a11y';
import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

const findOperatedProgramIds = async () => {
	const user = await prisma.user.findFirstOrThrow({
		where: { contact: { email: 'power@portal.test' } },
		select: { activeOrganizationId: true },
	});
	const accesses = await prisma.programAccess.findMany({
		where: { organizationId: user.activeOrganizationId ?? '', permission: ProgramPermission.operator },
		select: { programId: true },
	});

	return accesses.map(({ programId }) => programId);
};

const findOperatedMonthlyRecipient = async () =>
	prisma.recipient.findFirstOrThrow({
		where: {
			programId: { in: await findOperatedProgramIds() },
			program: { payoutInterval: PayoutInterval.monthly },
			payouts: { some: {} },
		},
		orderBy: { id: 'asc' },
		select: {
			id: true,
			contact: { select: { firstName: true, lastName: true } },
			program: { select: { programDurationInMonths: true } },
			_count: { select: { payouts: { where: { status: { not: PayoutStatus.failed } } } } },
		},
	});

const addPayouts = (recipientId: string, count: number, status: PayoutStatus = PayoutStatus.paid) =>
	prisma.payout.createMany({
		data: Array.from({ length: count }, () => ({
			recipientId,
			amount: 700,
			currency: Currency.SLE,
			paymentAt: new Date('2025-01-01T00:00:00.000Z'),
			status,
		})),
	});

const reviewTab = (page: Page) => page.getByRole('dialog').getByRole('tabpanel', { name: 'Review' });
const reviewHistory = (page: Page) => reviewTab(page).getByRole('list', { name: 'Review history' });

const writeNote = async (page: Page, button: string, text: string) => {
	const tab = reviewTab(page);
	await tab.getByRole('textbox', { name: 'Review note' }).fill(text);
	await tab.getByRole('button', { name: button, exact: true }).click();
	await expect(tab.getByRole('textbox', { name: 'Review note' })).toHaveValue('');
};

test('monitoring needs attention: page shows the table and tab', async ({ page }) => {
	await page.goto('/portal/monitoring/needs-attention');

	await expect(page.getByRole('link', { name: 'Needs Attention' })).toBeVisible();
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('monitoring needs attention: a manual flag lists the recipient until a note unflags them', async ({ page }) => {
	const recipient = await findOperatedMonthlyRecipient();
	const name = `${recipient.contact.firstName} ${recipient.contact.lastName}`;

	await page.goto(`/portal/management/recipients?recipientId=${recipient.id}`);
	await page.getByRole('dialog').getByRole('tab', { name: 'Review', exact: true }).click();
	const flagButton = reviewTab(page).getByRole('button', { name: 'Flag for review' });
	await reviewTab(page).getByRole('textbox', { name: 'Review note' }).fill('Too short');
	await expect(flagButton).toBeDisabled();
	await reviewTab(page).getByRole('textbox', { name: 'Review note' }).fill('x'.repeat(2001));
	await expect(reviewTab(page)).toContainText('At most 2000 characters, 1 too many.');
	await expect(flagButton).toBeDisabled();
	await writeNote(page, 'Flag for review', 'Reported a second phone number in the last survey.');
	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText('Flagged for review');
	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText('Flagged');

	await page.goto('/portal/monitoring/needs-attention');
	const row = page.getByTestId('data-table').locator('tbody tr').filter({ hasText: name });
	await expect(row).toContainText('Manually');
	await row.click();
	await expect(reviewTab(page)).toContainText('Reported a second phone number in the last survey.');

	await writeNote(page, 'Save note but keep flag', 'Phone was off, will call again tomorrow.');
	await expect(reviewTab(page).getByRole('button', { name: 'Unflag' })).toBeVisible();
	await writeNote(page, 'Unflag', 'Called the recipient: the old phone was lost, all fine.');

	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText('Resolved');
	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText(
		'Called the recipient: the old phone was lost, all fine.',
	);
	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText('Phone was off');

	// A resolved flag takes further notes in its own thread
	await reviewHistory(page).getByRole('button', { name: 'Add note' }).click();
	await writeNote(page, 'Save note', 'The partner confirmed the new phone number.');
	await expect(reviewHistory(page).getByRole('listitem').first()).toContainText('The partner confirmed');
	await expectNoA11yViolations(page);
	await expectToHaveScreenshot(page);

	const notes = await prisma.recipientReviewNote.findMany({
		where: { recipientId: recipient.id },
		orderBy: { createdAt: 'asc' },
		select: { id: true, action: true, caseId: true, authorUserId: true, authorName: true },
	});
	const flagId = notes[0]?.id;
	expect(notes.map(({ action, caseId }) => [action, caseId])).toEqual([
		['flag', null],
		['note', flagId],
		['unflag', flagId],
		['note', flagId],
	]);
	expect(notes.every(({ authorUserId, authorName }) => authorUserId && authorName)).toBe(true);
	expect(
		await prisma.recipient.findUniqueOrThrow({ where: { id: recipient.id }, select: { flaggedForReview: true } }),
	).toEqual({ flaggedForReview: false });

	await page.keyboard.press('Escape');
	await expect(row).toHaveCount(0);

	await page.getByTestId('data-table-filters-button').click();
	await expect(page.getByTestId('data-table-filter-reviewStatus-trigger')).toHaveText('Flagged');
	await page.getByTestId('data-table-filter-reviewStatus-trigger').click();
	await page.getByRole('option', { name: 'Resolved' }).click();
	await expect(page).toHaveURL(/reviewStatus=resolved/);
	await page.keyboard.press('Escape');
	await expect(row).toContainText('Resolved');
	await expect(row).toContainText('Manually');
	await expect(row).toContainText('by si_power_user global_owner');
});

test('monitoring needs attention: more payouts than planned list the recipient again after a further payout', async ({
	page,
}) => {
	const recipient = await findOperatedMonthlyRecipient();
	const name = `${recipient.contact.firstName} ${recipient.contact.lastName}`;
	const expected = recipient.program?.programDurationInMonths ?? 0;
	const payoutCount = Math.max(recipient._count.payouts, expected) + 1;
	await addPayouts(recipient.id, payoutCount - recipient._count.payouts);

	await page.goto('/portal/monitoring/needs-attention');
	const row = page.getByTestId('data-table').locator('tbody tr').filter({ hasText: name });
	await expect(row).toContainText('Automatically');
	await expect(row).toContainText(`More payouts than expected (${payoutCount}/${expected})`);
	await expectToHaveScreenshot(page);

	await row.click();
	await writeNote(page, 'Unflag', 'The extra payout was a duplicate import and is refunded.');
	expect(
		await prisma.recipientReviewNote.findMany({
			where: { recipientId: recipient.id },
			select: { action: true, caseId: true, text: true, authorName: true },
		}),
	).toEqual([
		{
			action: 'unflag',
			caseId: expect.stringMatching(/^automatic-\d+-.+$/),
			text: 'The extra payout was a duplicate import and is refunded.',
			authorName: 'si_power_user global_owner',
		},
	]);
	await page.keyboard.press('Escape');
	await expect(row).toHaveCount(0);

	await addPayouts(recipient.id, 1);
	await page.reload();
	await expect(row).toContainText(`More payouts than expected (${payoutCount + 1}/${expected})`);
});

test('monitoring needs attention: a payout corrected or moved after an unflag lists the recipient again', async ({
	page,
	form,
}) => {
	const recipient = await findOperatedMonthlyRecipient();
	const name = `${recipient.contact.firstName} ${recipient.contact.lastName}`;
	const expected = recipient.program?.programDurationInMonths ?? 0;
	await prisma.payout.deleteMany({ where: { recipientId: recipient.id } });
	await addPayouts(recipient.id, expected);
	await addPayouts(recipient.id, 1, PayoutStatus.failed);
	const otherPayout = await prisma.payout.findFirstOrThrow({
		where: { recipientId: { not: recipient.id }, recipient: { programId: { in: await findOperatedProgramIds() } } },
		select: { recipientId: true },
	});

	await page.goto(`/portal/management/recipients?recipientId=${recipient.id}`);
	await page.getByRole('dialog').getByRole('tab', { name: 'Review', exact: true }).click();
	await writeNote(page, 'Flag for review', 'Reported a second phone number in the last survey.');
	await writeNote(page, 'Unflag', 'Called the recipient: the old phone was lost, all fine.');

	await page.goto(`/portal/delivery/payouts?recipientId=${recipient.id}&payoutStatus=failed`);
	await page.locator('tbody tr').first().locator('td').first().click();
	await form.select('status', 'paid');
	await form.save();

	await page.goto('/portal/monitoring/needs-attention');
	const row = page.getByTestId('data-table').locator('tbody tr').filter({ hasText: name });
	await expect(row).toContainText('Automatically');
	await expect(row).toContainText(`More payouts than expected (${expected + 1}/${expected})`);
	await row.click();
	await writeNote(page, 'Unflag', 'The corrected payout is refunded by the partner.');
	await expect
		.poll(() =>
			prisma.recipientReviewNote.count({ where: { recipientId: recipient.id, reviewedPayoutCount: expected + 1 } }),
		)
		.toBe(1);
	await page.keyboard.press('Escape');
	await expect(row).toHaveCount(0);

	await page.goto(`/portal/delivery/payouts?recipientId=${otherPayout.recipientId}`);
	await page.locator('tbody tr').first().locator('td').first().click();
	await form.select('recipientId', name);
	await form.save();

	await page.goto('/portal/monitoring/needs-attention');
	await expect(row).toContainText(`More payouts than expected (${expected + 2}/${expected})`);
});

test('monitoring needs attention: a flagged recipient cannot be removed from the program', async ({ page }) => {
	const recipient = await findOperatedMonthlyRecipient();
	await prisma.payout.deleteMany({ where: { recipientId: recipient.id } });
	await prisma.recipient.update({ where: { id: recipient.id }, data: { flaggedForReview: true } });
	const findProgramId = async () =>
		(await prisma.recipient.findUniqueOrThrow({ where: { id: recipient.id }, select: { programId: true } })).programId;
	const removeFromProgram = async () => {
		await page.getByRole('dialog').getByRole('button', { name: 'Remove from program' }).click();
		await page
			.getByRole('dialog', { name: 'Remove from program?' })
			.getByRole('button', { name: 'Remove from program' })
			.click();
	};

	await page.goto(`/portal/management/recipients?recipientId=${recipient.id}`);
	await removeFromProgram();
	await expect(page.getByText('Recipient is flagged for review.')).toBeVisible();
	expect(await findProgramId()).not.toBeNull();

	await prisma.recipient.update({ where: { id: recipient.id }, data: { flaggedForReview: false } });
	await page.reload();
	await removeFromProgram();
	await expect.poll(findProgramId).toBeNull();
});
