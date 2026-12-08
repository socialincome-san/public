import { prisma } from '@/lib/database/prisma';
import { expect } from '@playwright/test';
import { test } from '../../test';
import {
	completeAmountStep,
	completeMonthlyPlanStep,
	completeQrContactStep,
	completeQrPaymentMethodStep,
	openDonationWizardFromDonatePage,
} from './utils/donation-wizard-flow';

// Seeded contributor with Stripe donations and the dashboard login actor's email
const EXISTING_CONTRIBUTOR_ID = 'contributor-core-high';
const EXISTING_EMAIL = 'coreh@dashboard.test';
const EXISTING_PAYMENT_REFERENCE = '1735689600000';

test('website donation wizard: a QR donation for an existing account is credited to it without unlocking the profile', async ({
	page,
}) => {
	const pendingBefore = await prisma.contribution.count({
		where: { contributorId: EXISTING_CONTRIBUTOR_ID, status: 'pending' },
	});

	await openDonationWizardFromDonatePage(page);
	await completeAmountStep(page, 7500);
	await completeMonthlyPlanStep(page);
	await completeQrPaymentMethodStep(page);
	await completeQrContactStep(page, { firstName: 'Someone', lastName: 'Else', email: EXISTING_EMAIL });

	const modal = page.getByTestId('donation-wizard-modal');
	await expect(modal.getByTestId('donation-wizard-qr-existing-account')).toBeVisible();

	await modal.getByTestId('donation-wizard-continue').click();
	await expect(modal.getByTestId('donation-wizard-step-thank-you')).toBeVisible();
	await expect(modal.getByText("We'll credit it to your existing account. Log in to see it.")).toBeVisible();
	await expect(modal.getByTestId('donation-wizard-step-onboarding')).toHaveCount(0);
	await expect(modal.getByTestId('donation-wizard-login-link')).toHaveAttribute(
		'href',
		`/en/chf/login?email=${encodeURIComponent(EXISTING_EMAIL)}`,
	);

	const contributor = await prisma.contributor.findUniqueOrThrow({
		where: { id: EXISTING_CONTRIBUTOR_ID },
		select: { paymentReferenceId: true, contact: { select: { firstName: true, lastName: true } } },
	});
	expect(contributor).toEqual({
		paymentReferenceId: EXISTING_PAYMENT_REFERENCE,
		contact: { firstName: 'contributor_core_high', lastName: 'recurring' },
	});

	const pendingAfter = await prisma.contribution.findMany({
		where: { contributorId: EXISTING_CONTRIBUTOR_ID, status: 'pending' },
		select: { amount: true },
	});
	expect(pendingAfter).toHaveLength(pendingBefore + 1);
});
