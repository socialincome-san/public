import { expect } from '@playwright/test';
import { expectNoA11yViolations } from '../../a11y';
import { findLatestSignInLink } from '../../setup/utils';
import { test } from '../../test';
import {
	completeAmountStep,
	completeMonthlyPlanStep,
	completeQrContactStep,
	completeQrPaymentMethodStep,
	openDonationWizardFromDonatePage,
} from './utils/donation-wizard-flow';

// The seeded dashboard login actor, who has donated before
const EXISTING_EMAIL = 'coreh@dashboard.test';
const DONATE_PATH = '/en/chf/get-involved/individuals/donate';

test('website donation wizard: a QR donor with an account logs in from the wizard and comes back to donate', async ({
	page,
}) => {
	const modal = page.getByTestId('donation-wizard-modal');
	const contactStep = modal.getByTestId('donation-wizard-step-qr-contact');
	const prompt = modal.getByTestId('donation-wizard-qr-existing-account');

	await openDonationWizardFromDonatePage(page);
	await completeAmountStep(page, 7500);
	await completeMonthlyPlanStep(page);
	await completeQrPaymentMethodStep(page);

	await contactStep.getByTestId('form-item-firstName').locator('input').fill('Core');
	await contactStep.getByTestId('form-item-lastName').locator('input').fill('High');
	// The account is found regardless of how the email is capitalised
	await contactStep.getByTestId('form-item-email').locator('input').fill('CoreH@Dashboard.test');
	await modal.getByTestId('donation-wizard-qr-generate').click();
	await expect(prompt).toContainText('Welcome back!');
	await expect(prompt).toContainText('CoreH@Dashboard.test');
	await expectNoA11yViolations(page);

	await prompt.getByRole('button', { name: 'Use a different email' }).click();
	const emailInput = contactStep.getByTestId('form-item-email').locator('input');
	await expect(emailInput).toHaveValue('CoreH@Dashboard.test');
	await emailInput.fill(EXISTING_EMAIL);
	await modal.getByTestId('donation-wizard-qr-generate').click();

	const previousLink = await findLatestSignInLink(page.request, EXISTING_EMAIL);
	await prompt.getByTestId('donation-wizard-qr-send-login-link').click();
	await expect(prompt).toContainText('Check your inbox');
	await expectNoA11yViolations(page);
	await expect.poll(() => findLatestSignInLink(page.request, EXISTING_EMAIL), { timeout: 15_000 }).not.toBe(previousLink);
	const loginLink = await findLatestSignInLink(page.request, EXISTING_EMAIL);
	if (!loginLink) {
		throw new Error(`No sign-in link for ${EXISTING_EMAIL}`);
	}

	await page.goto(loginLink);
	await page.getByTestId('confirm-login-button').filter({ visible: true }).click();
	await page.waitForURL((url) => url.pathname === DONATE_PATH);

	await openDonationWizardFromDonatePage(page);
	await completeAmountStep(page, 7500);
	await completeMonthlyPlanStep(page);
	await completeQrPaymentMethodStep(page);
	await expect(contactStep.getByTestId('form-item-email').locator('input')).toHaveValue(EXISTING_EMAIL);
	await completeQrContactStep(page, { firstName: 'contributor_core_high', lastName: 'recurring', email: EXISTING_EMAIL });
});
