import { type WebsiteCurrency, defaultCurrency } from '@/lib/i18n/utils';
import { getContributorCommunityStatsAction } from '@/modules/contributors/contributor.actions';
import type { ContributorCommunityStats } from '@/modules/contributors/contributor.types';
import type { QrBillDisplay } from '@/modules/qr-bills/qr-bill.types';
import { type EventObject, and, assign, fromCallback, setup, spawnChild, stopChild } from 'xstate';
import { buildCompletedDonationSummary } from '../steps/step-stripe-checkout/map-wizard-to-stripe-checkout';
import {
	type Cadence,
	type DonationAmountContext,
	type OneTimePlanChoice,
	type PaybackRequest,
	type PaymentMethod,
	type PlanTier,
	type PresetAmount,
	getPaybackAmountWithExtra,
	isAmountValid,
} from '../utils/donation-amount';
import {
	monthlyPlanStepDefaults,
	oneTimePlanStepDefaults,
	paymentContextForOneTimePlanChoice,
	wizardContextFromFormAmount,
	wizardContextFromResumedDonation,
} from './donation-machine-logic';
import {
	type DonationWizardContext,
	type QrBillError,
	type QrDonorContext,
	type ResumableWizardStep,
	getInitialWizardContext,
	resetQrBillContext,
	resetStripeCheckoutContext,
} from './donation-wizard-context';

type CommunityStatsLoadedEvent = { type: 'COMMUNITY_STATS_LOADED'; stats: ContributorCommunityStats };

type DonationMachineTypes = {
	context: DonationWizardContext;
	tags: 'currencyEditable';
	events:
		| { type: 'OPEN'; currency: WebsiteCurrency; monthlyIncome?: number | null }
		| { type: 'OPEN_FROM_FORM'; context: DonationAmountContext }
		| { type: 'OPEN_FOR_PAYBACK'; payback: PaybackRequest; currency: WebsiteCurrency }
		| { type: 'RESUME'; context: DonationAmountContext; step: ResumableWizardStep }
		| {
				type: 'OPEN_FROM_STRIPE_RETURN';
				context: DonationAmountContext | null;
				sessionId: string;
				currency: WebsiteCurrency;
				// Only for analytics: the wallet of a payment made in the donation bar
				expressPaymentType?: string;
		  }
		| { type: 'CLOSE' }
		| { type: 'SET_CURRENCY'; value: WebsiteCurrency }
		| { type: 'SET_MONTHLY_INCOME'; value: number | null }
		| { type: 'SELECT_ONE_PERCENT' }
		| { type: 'SET_PRESET_AMOUNT'; value: PresetAmount | 'other' }
		| { type: 'SET_CUSTOM_AMOUNT'; value: number | null }
		| { type: 'SET_CADENCE'; value: Cadence }
		| { type: 'SET_ONE_TIME_PLAN_CHOICE'; value: OneTimePlanChoice }
		| { type: 'SET_PAYBACK_EXTRA'; value: boolean }
		| { type: 'SET_TIER'; value: PlanTier }
		| { type: 'SET_PAYMENT_METHOD'; value: PaymentMethod }
		| { type: 'SET_COVER_TRANSACTION_COSTS'; value: boolean }
		| { type: 'SUBMIT' }
		| { type: 'PROCEED_TO_PAYMENT' }
		| { type: 'COMPLETE' }
		| { type: 'START_QR_FLOW' }
		| { type: 'QR_CONTACT_SUBMIT'; requestId: string; donor: Omit<QrDonorContext, 'language'>; language: string }
		| {
				type: 'QR_BILL_READY';
				requestId: string;
				contributorReferenceId: string;
				contributionReferenceId: string;
				display: QrBillDisplay;
		  }
		| { type: 'QR_BILL_ERROR'; requestId: string; error: QrBillError }
		| { type: 'QR_CONTACT_EDIT' }
		| { type: 'QR_PAYMENT_CONFIRMED' }
		| { type: 'START_STRIPE_CHECKOUT' }
		| { type: 'STRIPE_CHECKOUT_REQUESTED'; requestId: string }
		| {
				type: 'STRIPE_CHECKOUT_READY';
				requestId: string;
				clientSecret: string;
				sessionId: string;
				publishableKey: string;
		  }
		| { type: 'STRIPE_CHECKOUT_ERROR'; requestId: string; message: string }
		| { type: 'STRIPE_CHECKOUT_RETRY' }
		| { type: 'STRIPE_CHECKOUT_COMPLETE' }
		| { type: 'DONATION_ONBOARDING_PERSONAL_COMPLETE'; email: string }
		| { type: 'DONATION_ONBOARDING_SKIP_TO_THANK_YOU'; email?: string; isLoggedInDonor?: boolean }
		| { type: 'DONATION_ONBOARDING_REFERRAL_COMPLETE' }
		| { type: 'BACK' }
		| CommunityStatsLoadedEvent;
};

// setup() only reads the types of this object.
const machineTypes: Partial<DonationMachineTypes> = {};

export const donationWizardMachine = setup({
	types: machineTypes,
	actors: {
		loadCommunityStats: fromCallback<EventObject, undefined, CommunityStatsLoadedEvent>(({ sendBack }) => {
			void getContributorCommunityStatsAction()
				.then((result) => {
					if (result.success) {
						sendBack({ type: 'COMMUNITY_STATS_LOADED', stats: result.data });
					}
				})
				// Without the stats the wizard only leaves out the supporters line.
				.catch(() => undefined);
		}),
	},
	guards: {
		canSubmitMonthly: ({ context }) => isAmountValid(context) && context.cadence === 'monthly',
		canSubmitOneTime: ({ context }) => isAmountValid(context) && context.cadence === 'one-time',
		fromFormMonthly: ({ event }) =>
			event.type === 'OPEN_FROM_FORM' && isAmountValid(event.context) && event.context.cadence === 'monthly',
		fromFormOneTime: ({ event }) =>
			event.type === 'OPEN_FROM_FORM' && isAmountValid(event.context) && event.context.cadence === 'one-time',
		isMonthlyCadence: ({ event }) => event.type === 'SET_CADENCE' && event.value === 'monthly',
		isOneTimeCadence: ({ event }) => event.type === 'SET_CADENCE' && event.value === 'one-time',
		isMonthlyContext: ({ context }) => context.cadence === 'monthly',
		isOnlinePayment: ({ context }) => context.paymentMethod === 'online',
		returnsToOneTimePlanStep: ({ context }) => context.returnsToOneTimePlanStep,
		// A payback amount is fixed, so the amount step with its 1 % plan is never shown
		isNotPayback: ({ context }) => context.payback === undefined,
		hasValidAmount: ({ context }) => isAmountValid(context),
	},
	actions: {
		resetContext: assign(({ context }) => getInitialWizardContext(context.currency)),
		assignResumedDonation: assign(({ event }) =>
			event.type === 'RESUME' ? wizardContextFromResumedDonation(event.context, event.step) : {},
		),
	},
}).createMachine({
	id: 'donationWizard',
	initial: 'closed',
	context: getInitialWizardContext(defaultCurrency),
	on: {
		COMMUNITY_STATS_LOADED: {
			actions: assign({ communityStats: ({ event }) => event.stats }),
		},
	},
	states: {
		closed: {
			entry: stopChild('communityStats'),
			// The steps never wait for the stats: they only add the supporters line once they arrive.
			exit: spawnChild('loadCommunityStats', { id: 'communityStats' }),
			on: {
				OPEN: {
					target: 'stepAmount',
					actions: assign(({ event }) => getInitialWizardContext(event.currency, event.monthlyIncome)),
				},
				OPEN_FROM_FORM: [
					{
						guard: 'fromFormMonthly',
						target: 'stepPlanMonthly',
						actions: assign(({ event }) => ({
							...wizardContextFromFormAmount(event.context),
							...monthlyPlanStepDefaults,
						})),
					},
					{
						guard: 'fromFormOneTime',
						target: 'stepPlanOneTime',
						actions: assign(({ event }) => ({
							...wizardContextFromFormAmount(event.context),
							...oneTimePlanStepDefaults,
						})),
					},
				],
				OPEN_FOR_PAYBACK: {
					target: 'stepPlanOneTime',
					actions: assign(({ event }) => ({
						...getInitialWizardContext(event.currency),
						...oneTimePlanStepDefaults,
						cadence: 'one-time' as const,
						selectedAmount: 'other' as const,
						customAmount: event.payback.amount,
						payback: event.payback,
					})),
				},
				RESUME: [
					{
						guard: ({ event }) => event.step === 'stepPlanMonthly',
						target: 'stepPlanMonthly',
						actions: 'assignResumedDonation',
					},
					{
						guard: ({ event }) => event.step === 'stepPlanOneTime',
						target: 'stepPlanOneTime',
						actions: 'assignResumedDonation',
					},
					{
						guard: ({ event }) => event.step === 'stepPayment',
						target: 'stepPayment',
						actions: 'assignResumedDonation',
					},
					{
						guard: ({ event }) => event.step === 'stepStripeCheckout',
						target: 'stepStripeCheckout',
						actions: 'assignResumedDonation',
					},
					{
						guard: ({ event }) => event.step === 'stepQrContact',
						target: 'stepQrContact',
						actions: 'assignResumedDonation',
					},
				],
				OPEN_FROM_STRIPE_RETURN: {
					target: 'stepOnboardingPersonal',
					actions: assign(({ event }) => ({
						...getInitialWizardContext(event.currency),
						...(event.context ?? {}),
						paymentMethod: 'online' as const,
						stripeCheckoutSessionId: event.sessionId,
						completedDonationSummary: event.context ? buildCompletedDonationSummary(event.context) : null,
						wizardPaymentSource: 'stripe' as const,
					})),
				},
			},
		},
		stepAmount: {
			tags: 'currencyEditable',
			on: {
				SET_CURRENCY: {
					actions: assign({
						currency: ({ event }) => event.value,
					}),
				},
				SET_MONTHLY_INCOME: {
					actions: assign({
						monthlyIncome: ({ event }) => event.value,
						selectedAmount: () => null,
						customAmount: () => null,
					}),
				},
				SELECT_ONE_PERCENT: {
					actions: assign({
						selectedAmount: () => null,
						customAmount: () => null,
					}),
				},
				SET_PRESET_AMOUNT: {
					actions: assign({
						selectedAmount: ({ event }) => event.value,
						customAmount: () => null,
					}),
				},
				SET_CUSTOM_AMOUNT: {
					actions: assign({
						customAmount: ({ event }) => event.value,
						selectedAmount: () => 'other' as const,
					}),
				},
				SET_CADENCE: {
					actions: assign({
						cadence: ({ event }) => event.value,
					}),
				},
				SUBMIT: [
					{
						guard: 'canSubmitMonthly',
						target: 'stepPlanMonthly',
						actions: assign({
							selectedTier: () => '1x' as const,
							...monthlyPlanStepDefaults,
						}),
					},
					{
						guard: 'canSubmitOneTime',
						target: 'stepPlanOneTime',
						actions: assign(oneTimePlanStepDefaults),
					},
				],
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepPlanMonthly: {
			tags: 'currencyEditable',
			on: {
				SET_CURRENCY: {
					actions: assign({
						currency: ({ event }) => event.value,
					}),
				},
				SET_TIER: {
					actions: assign({
						selectedTier: ({ event }) => event.value,
					}),
				},
				SET_CADENCE: [
					{
						guard: 'isOneTimeCadence',
						target: 'stepPlanOneTime',
						actions: assign({
							cadence: () => 'one-time' as const,
							...oneTimePlanStepDefaults,
						}),
					},
				],
				PROCEED_TO_PAYMENT: {
					target: 'stepPayment',
					actions: assign({
						paymentMethod: () => 'qr' as const,
						coverTransactionCosts: () => true,
						...monthlyPlanStepDefaults,
						...resetStripeCheckoutContext,
						...resetQrBillContext,
						wizardPaymentSource: null,
					}),
				},
				BACK: 'stepAmount',
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepPlanOneTime: {
			tags: 'currencyEditable',
			on: {
				SET_CURRENCY: {
					actions: assign({
						currency: ({ event }) => event.value,
					}),
				},
				SET_ONE_TIME_PLAN_CHOICE: {
					actions: assign({
						oneTimePlanChoice: ({ event }) => event.value,
					}),
				},
				SET_PAYBACK_EXTRA: {
					actions: assign(({ context, event }) =>
						context.payback
							? {
									customAmount: event.value ? getPaybackAmountWithExtra(context.payback.amount) : context.payback.amount,
								}
							: {},
					),
				},
				SET_CADENCE: [
					{
						guard: and(['isMonthlyCadence', 'isNotPayback']),
						target: 'stepPlanMonthly',
						actions: assign({
							cadence: () => 'monthly' as const,
							selectedTier: () => '1x' as const,
							...monthlyPlanStepDefaults,
						}),
					},
				],
				PROCEED_TO_PAYMENT: {
					guard: 'hasValidAmount',
					target: 'stepPayment',
					actions: assign(({ context }) => ({
						paymentMethod: 'qr' as const,
						coverTransactionCosts: true,
						...paymentContextForOneTimePlanChoice(context.oneTimePlanChoice),
						...resetStripeCheckoutContext,
						...resetQrBillContext,
						wizardPaymentSource: null,
					})),
				},
				BACK: {
					guard: 'isNotPayback',
					target: 'stepAmount',
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepPayment: {
			tags: 'currencyEditable',
			on: {
				SET_CURRENCY: {
					actions: assign({
						currency: ({ event }) => event.value,
					}),
				},
				SET_PAYMENT_METHOD: {
					actions: assign(({ event }) => ({
						paymentMethod: event.value,
						coverTransactionCosts: event.value === 'online' ? true : false,
						...resetStripeCheckoutContext,
						...(event.value === 'online' ? resetQrBillContext : {}),
					})),
				},
				SET_COVER_TRANSACTION_COSTS: {
					actions: assign({
						coverTransactionCosts: ({ event }) => event.value,
					}),
				},
				BACK: [
					{
						guard: 'returnsToOneTimePlanStep',
						target: 'stepPlanOneTime',
					},
					{
						guard: 'isMonthlyContext',
						target: 'stepPlanMonthly',
					},
					{
						target: 'stepPlanOneTime',
					},
				],
				START_STRIPE_CHECKOUT: {
					guard: 'isOnlinePayment',
					target: 'stepStripeCheckout',
					actions: assign({
						...resetStripeCheckoutContext,
						...resetQrBillContext,
						wizardPaymentSource: 'stripe',
						stripeCheckoutStatus: () => 'loading' as const,
					}),
				},
				START_QR_FLOW: {
					guard: ({ context }) => context.paymentMethod === 'qr',
					target: 'stepQrContact',
					actions: assign({
						...resetQrBillContext,
						...resetStripeCheckoutContext,
						wizardPaymentSource: 'qr',
					}),
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepQrContact: {
			on: {
				QR_CONTACT_SUBMIT: {
					actions: assign({
						qrBillRequestId: ({ event }) => event.requestId,
						qrDonor: ({ event }) => ({
							...event.donor,
							language: event.language,
						}),
						qrBillStatus: () => 'loading' as const,
						qrBillError: () => null,
					}),
				},
				QR_BILL_READY: {
					guard: ({ context, event }) => event.requestId === context.qrBillRequestId,
					target: 'stepQrBill',
					actions: assign({
						qrContributorReferenceId: ({ event }) => event.contributorReferenceId,
						qrContributionReferenceId: ({ event }) => event.contributionReferenceId,
						qrBillDisplay: ({ event }) => event.display,
						qrBillStatus: () => 'ready' as const,
						qrBillError: () => null,
					}),
				},
				QR_BILL_ERROR: {
					guard: ({ context, event }) => event.requestId === context.qrBillRequestId,
					actions: assign({
						qrBillStatus: () => 'error' as const,
						qrBillError: ({ event }) => event.error,
					}),
				},
				QR_CONTACT_EDIT: {
					actions: assign({
						qrBillStatus: () => 'idle' as const,
						qrBillError: () => null,
					}),
				},
				BACK: {
					guard: ({ context }) => context.qrContributorReferenceId === null,
					target: 'stepPayment',
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepQrBill: {
			on: {
				QR_PAYMENT_CONFIRMED: {
					target: 'stepOnboardingPersonal',
					actions: assign(({ context }) => ({
						completedDonationSummary: buildCompletedDonationSummary(context),
						qrBillDisplay: null,
					})),
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepStripeCheckout: {
			on: {
				STRIPE_CHECKOUT_REQUESTED: {
					actions: assign({ stripeCheckoutRequestId: ({ event }) => event.requestId }),
				},
				STRIPE_CHECKOUT_READY: {
					guard: ({ context, event }) => event.requestId === context.stripeCheckoutRequestId,
					actions: assign({
						stripeClientSecret: ({ event }) => event.clientSecret,
						stripeCheckoutSessionId: ({ event }) => event.sessionId,
						stripePublishableKey: ({ event }) => event.publishableKey,
						stripeCheckoutStatus: () => 'ready' as const,
						stripeCheckoutError: () => null,
					}),
				},
				STRIPE_CHECKOUT_ERROR: {
					guard: ({ context, event }) => event.requestId === context.stripeCheckoutRequestId,
					actions: assign({
						stripeCheckoutStatus: () => 'error' as const,
						stripeCheckoutError: ({ event }) => event.message,
						stripeClientSecret: () => null,
						stripePublishableKey: () => null,
					}),
				},
				STRIPE_CHECKOUT_RETRY: {
					actions: assign({
						stripeCheckoutStatus: () => 'loading' as const,
						stripeCheckoutError: () => null,
						stripeClientSecret: () => null,
						stripeCheckoutSessionId: () => null,
						stripePublishableKey: () => null,
					}),
				},
				BACK: {
					target: 'stepPayment',
					actions: assign(resetStripeCheckoutContext),
				},
				STRIPE_CHECKOUT_COMPLETE: {
					target: 'stepOnboardingPersonal',
					actions: assign(({ context }) => ({
						completedDonationSummary: buildCompletedDonationSummary(context),
						wizardPaymentSource: 'stripe',
						stripeClientSecret: null,
						stripePublishableKey: null,
						stripeCheckoutStatus: 'idle' as const,
					})),
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepOnboardingPersonal: {
			on: {
				DONATION_ONBOARDING_PERSONAL_COMPLETE: {
					target: 'stepOnboardingReferral',
					actions: assign({
						loginEmail: ({ event }) => event.email,
					}),
				},
				DONATION_ONBOARDING_SKIP_TO_THANK_YOU: {
					target: 'stepThankYou',
					actions: assign({
						loginEmail: ({ context, event }) => event.email ?? context.loginEmail,
						isLoggedInDonor: ({ event }) => event.isLoggedInDonor ?? false,
					}),
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepOnboardingReferral: {
			on: {
				DONATION_ONBOARDING_REFERRAL_COMPLETE: {
					target: 'stepThankYou',
				},
				DONATION_ONBOARDING_SKIP_TO_THANK_YOU: {
					target: 'stepThankYou',
					actions: assign({
						loginEmail: ({ context, event }) => event.email ?? context.loginEmail,
						isLoggedInDonor: ({ event }) => event.isLoggedInDonor ?? false,
					}),
				},
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
		stepThankYou: {
			on: {
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
				},
			},
		},
	},
});
