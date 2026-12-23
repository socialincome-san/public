import type { WebsiteCurrency } from '@/lib/i18n/utils';
import type { ContributorCommunityStats } from '@/modules/contributors/contributor.types';
import type { QrBillDisplay } from '@/modules/qr-bills/qr-bill.types';
import type { CompletedDonationSummary } from '../steps/step-stripe-checkout/map-wizard-to-stripe-checkout';
import { type DonationAmountContext, getInitialDonationContext } from '../utils/donation-amount';

export type DonationWizardEntry =
	'stepAmount' | 'stepPlanMonthly' | 'stepPlanOneTime' | 'stepPayment' | 'stepStripeCheckout' | 'stepQrContact';

// Steps after the amount is chosen and before anything is paid or a QR bill exists, which the donation bar can reopen.
export type ResumableWizardStep = Exclude<DonationWizardEntry, 'stepAmount'>;

type StripeCheckoutStatus = 'idle' | 'loading' | 'ready' | 'error';

type QrBillStatus = 'idle' | 'loading' | 'ready' | 'error';
export type QrBillError = 'account-exists' | 'failed';

type WizardPaymentSource = 'stripe' | 'qr' | null;

export type QrDonorContext = {
	firstName: string;
	lastName: string;
	email: string;
	language: string;
};

export type DonationWizardContext = DonationAmountContext & {
	communityStats: ContributorCommunityStats | null;
	// Only the answer to this request may fill the checkout: earlier requests cannot be cancelled and may answer late
	stripeCheckoutRequestId: string | null;
	stripeCheckoutSessionId: string | null;
	stripeClientSecret: string | null;
	stripePublishableKey: string | null;
	stripeCheckoutStatus: StripeCheckoutStatus;
	stripeCheckoutError: string | null;
	completedDonationSummary: CompletedDonationSummary | null;
	loginEmail: string | null;
	isLoggedInDonor: boolean;
	wizardPaymentSource: WizardPaymentSource;
	// Like stripeCheckoutRequestId: a late bill may be in a currency the donor has changed since
	qrBillRequestId: string | null;
	qrDonor: QrDonorContext | null;
	qrContributorReferenceId: string | null;
	qrContributionReferenceId: string | null;
	qrBillDisplay: QrBillDisplay | null;
	qrBillStatus: QrBillStatus;
	qrBillError: QrBillError | null;
};

export const resetStripeCheckoutContext = {
	stripeCheckoutRequestId: null,
	stripeCheckoutSessionId: null,
	stripeClientSecret: null,
	stripePublishableKey: null,
	stripeCheckoutStatus: 'idle' as const,
	stripeCheckoutError: null,
};

export const resetQrBillContext = {
	qrBillRequestId: null,
	qrDonor: null,
	qrContributorReferenceId: null,
	qrContributionReferenceId: null,
	qrBillDisplay: null,
	qrBillStatus: 'idle' as const,
	qrBillError: null,
};

export const getInitialWizardContext = (
	currency: WebsiteCurrency,
	monthlyIncome?: number | null,
): DonationWizardContext => ({
	...getInitialDonationContext(currency, monthlyIncome),
	communityStats: null,
	...resetStripeCheckoutContext,
	completedDonationSummary: null,
	loginEmail: null,
	isLoggedInDonor: false,
	wizardPaymentSource: null,
	...resetQrBillContext,
});
