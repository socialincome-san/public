import { type WebsiteCurrency, defaultCurrency } from '@/lib/i18n/utils';
import { getContributorCommunityStatsAction } from '@/modules/contributors/contributor.actions';
import type { ContributorCommunityStats } from '@/modules/contributors/contributor.types';
import type { QrBillDisplay } from '@/modules/qr-bills/qr-bill.types';
import { and, assign, fromPromise, setup } from 'xstate';
import { buildCompletedDonationSummary } from '../steps/step-stripe-checkout/map-wizard-to-stripe-checkout';
import {
	type Cadence,
	type DonationAmountContext,
	type OneTimePlanChoice,
	type PaymentMethod,
	type PlanTier,
	type PresetAmount,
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
	type QrDonorContext,
	type ResumableWizardStep,
	getInitialWizardContext,
	resetQrBillContext,
	resetStripeCheckoutContext,
} from './donation-wizard-context';

export const donationWizardMachine = setup({
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- XState uses this empty object to carry machine types.
	types: {} as {
		context: DonationWizardContext;
		tags: 'currencyEditable';
		events:
			| { type: 'OPEN'; currency: WebsiteCurrency }
			| { type: 'OPEN_FROM_FORM'; context: DonationAmountContext }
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
			| { type: 'SET_TIER'; value: PlanTier }
			| { type: 'SET_PAYMENT_METHOD'; value: PaymentMethod }
			| { type: 'SET_COVER_TRANSACTION_COSTS'; value: boolean }
			| { type: 'SUBMIT' }
			| { type: 'PROCEED_TO_PAYMENT' }
			| { type: 'COMPLETE' }
			| { type: 'START_QR_FLOW' }
			| { type: 'QR_CONTACT_SUBMIT'; donor: Omit<QrDonorContext, 'language'>; language: string }
			| {
					type: 'QR_BILL_READY';
					contributorReferenceId: string;
					contributionReferenceId: string;
					display: QrBillDisplay;
			  }
			| { type: 'QR_BILL_ERROR'; message: string }
			| { type: 'QR_PAYMENT_CONFIRMED' }
			| { type: 'START_STRIPE_CHECKOUT' }
			| { type: 'STRIPE_CHECKOUT_READY'; clientSecret: string; sessionId: string; publishableKey: string }
			| { type: 'STRIPE_CHECKOUT_ERROR'; message: string }
			| { type: 'STRIPE_CHECKOUT_RETRY' }
			| { type: 'STRIPE_CHECKOUT_BACK' }
			| { type: 'STRIPE_CHECKOUT_COMPLETE' }
			| { type: 'DONATION_ONBOARDING_PERSONAL_COMPLETE'; email: string }
			| { type: 'DONATION_ONBOARDING_SKIP_TO_THANK_YOU'; email?: string; isLoggedInDonor?: boolean }
			| { type: 'DONATION_ONBOARDING_REFERRAL_COMPLETE' }
			| { type: 'BACK' };
	},
	actors: {
		loadCommunityStats: fromPromise(async (): Promise<ContributorCommunityStats | null> => {
			const result = await getContributorCommunityStatsAction();

			return result.success ? result.data : null;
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
		pendingStepIsMonthlyPlan: ({ context }) => context.pendingStep === 'stepPlanMonthly',
		pendingStepIsOneTimePlan: ({ context }) => context.pendingStep === 'stepPlanOneTime',
		pendingStepIsPayment: ({ context }) => context.pendingStep === 'stepPayment',
		pendingStepIsStripeCheckout: ({ context }) => context.pendingStep === 'stepStripeCheckout',
		pendingStepIsQrContact: ({ context }) => context.pendingStep === 'stepQrContact',
		pendingStepIsAmount: ({ context }) => context.pendingStep === 'stepAmount',
	},
	actions: {
		resetContext: assign(({ context }) => getInitialWizardContext(context.currency)),
		assignFailedCommunityStats: assign({
			communityStats: () => null,
			pendingStep: () => null,
		}),
		assignMonthlyIncome: assign(({ event }) =>
			event.type === 'SET_MONTHLY_INCOME' ? { monthlyIncome: event.value, selectedAmount: null, customAmount: null } : {},
		),
		assignOnePercent: assign({ selectedAmount: () => null, customAmount: () => null }),
		assignPresetAmount: assign(({ event }) =>
			event.type === 'SET_PRESET_AMOUNT' ? { selectedAmount: event.value, customAmount: null } : {},
		),
		assignCustomAmount: assign(({ event }) =>
			event.type === 'SET_CUSTOM_AMOUNT' ? { customAmount: event.value, selectedAmount: 'other' as const } : {},
		),
		assignCadence: assign(({ event }) => (event.type === 'SET_CADENCE' ? { cadence: event.value } : {})),
		assignStripeCheckoutReady: assign(({ event }) =>
			event.type === 'STRIPE_CHECKOUT_READY'
				? {
						stripeClientSecret: event.clientSecret,
						stripeCheckoutSessionId: event.sessionId,
						stripePublishableKey: event.publishableKey,
						stripeCheckoutStatus: 'ready' as const,
						stripeCheckoutError: null,
					}
				: {},
		),
		assignStripeCheckoutError: assign(({ event }) =>
			event.type === 'STRIPE_CHECKOUT_ERROR'
				? {
						stripeCheckoutStatus: 'error' as const,
						stripeCheckoutError: event.message,
						stripeClientSecret: null,
						stripePublishableKey: null,
					}
				: {},
		),
	},
}).createMachine({
	id: 'donationWizard',
	initial: 'closed',
	context: getInitialWizardContext(defaultCurrency),
	states: {
		closed: {
			on: {
				OPEN: {
					target: 'loadingCommunityStats',
					actions: assign(({ event }) => ({
						...getInitialWizardContext(event.currency),
						pendingStep: 'stepAmount' as const,
					})),
				},
				OPEN_FROM_FORM: [
					{
						guard: 'fromFormMonthly',
						target: 'loadingCommunityStats',
						actions: assign(({ event }) => ({
							...wizardContextFromFormAmount(event.context),
							...monthlyPlanStepDefaults,
							pendingStep: 'stepPlanMonthly' as const,
						})),
					},
					{
						guard: 'fromFormOneTime',
						target: 'loadingCommunityStats',
						actions: assign(({ event }) => ({
							...wizardContextFromFormAmount(event.context),
							...oneTimePlanStepDefaults,
							pendingStep: 'stepPlanOneTime' as const,
						})),
					},
				],
				RESUME: {
					target: 'loadingCommunityStats',
					actions: assign(({ event }) => wizardContextFromResumedDonation(event.context, event.step)),
				},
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
		loadingCommunityStats: {
			invoke: {
				src: 'loadCommunityStats',
				onDone: [
					{
						guard: 'pendingStepIsMonthlyPlan',
						target: 'stepPlanMonthly',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
					{
						guard: 'pendingStepIsOneTimePlan',
						target: 'stepPlanOneTime',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
					{
						guard: 'pendingStepIsPayment',
						target: 'stepPayment',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
					{
						guard: 'pendingStepIsStripeCheckout',
						target: 'stepStripeCheckout',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
					{
						guard: 'pendingStepIsQrContact',
						target: 'stepQrContact',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
					{
						target: 'stepAmount',
						actions: assign({
							communityStats: ({ event }) => event.output,
							pendingStep: () => null,
						}),
					},
				],
				onError: [
					{
						guard: 'pendingStepIsMonthlyPlan',
						target: 'stepPlanMonthly',
						actions: 'assignFailedCommunityStats',
					},
					{
						guard: 'pendingStepIsOneTimePlan',
						target: 'stepPlanOneTime',
						actions: 'assignFailedCommunityStats',
					},
					{
						guard: 'pendingStepIsPayment',
						target: 'stepPayment',
						actions: 'assignFailedCommunityStats',
					},
					{
						guard: 'pendingStepIsStripeCheckout',
						target: 'stepStripeCheckout',
						actions: 'assignFailedCommunityStats',
					},
					{
						guard: 'pendingStepIsQrContact',
						target: 'stepQrContact',
						actions: 'assignFailedCommunityStats',
					},
					{
						target: 'stepAmount',
						actions: 'assignFailedCommunityStats',
					},
				],
			},
			on: {
				// A donation resumed on the card checkout step requests its Stripe session while the stats still load.
				STRIPE_CHECKOUT_READY: { actions: 'assignStripeCheckoutReady' },
				STRIPE_CHECKOUT_ERROR: { actions: 'assignStripeCheckoutError' },
				// The amount step is already shown while the stats load, so keep what the donor enters there.
				SET_MONTHLY_INCOME: { guard: 'pendingStepIsAmount', actions: 'assignMonthlyIncome' },
				SELECT_ONE_PERCENT: { guard: 'pendingStepIsAmount', actions: 'assignOnePercent' },
				SET_PRESET_AMOUNT: { guard: 'pendingStepIsAmount', actions: 'assignPresetAmount' },
				SET_CUSTOM_AMOUNT: { guard: 'pendingStepIsAmount', actions: 'assignCustomAmount' },
				SET_CADENCE: { guard: 'pendingStepIsAmount', actions: 'assignCadence' },
				SUBMIT: [
					{
						guard: and(['pendingStepIsAmount', 'canSubmitMonthly']),
						actions: assign({
							pendingStep: () => 'stepPlanMonthly' as const,
							selectedTier: () => '1x' as const,
							...monthlyPlanStepDefaults,
						}),
					},
					{
						guard: and(['pendingStepIsAmount', 'canSubmitOneTime']),
						actions: assign({ pendingStep: () => 'stepPlanOneTime' as const, ...oneTimePlanStepDefaults }),
					},
				],
				CLOSE: {
					target: 'closed',
					actions: 'resetContext',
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
				SET_MONTHLY_INCOME: { actions: 'assignMonthlyIncome' },
				SELECT_ONE_PERCENT: { actions: 'assignOnePercent' },
				SET_PRESET_AMOUNT: { actions: 'assignPresetAmount' },
				SET_CUSTOM_AMOUNT: { actions: 'assignCustomAmount' },
				SET_CADENCE: { actions: 'assignCadence' },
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
				SET_CADENCE: [
					{
						guard: 'isMonthlyCadence',
						target: 'stepPlanMonthly',
						actions: assign({
							cadence: () => 'monthly' as const,
							selectedTier: () => '1x' as const,
							...monthlyPlanStepDefaults,
						}),
					},
				],
				PROCEED_TO_PAYMENT: {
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
				BACK: 'stepAmount',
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
						qrDonor: ({ event }) => ({
							...event.donor,
							language: event.language,
						}),
						qrBillStatus: () => 'loading' as const,
						qrBillError: () => null,
					}),
				},
				QR_BILL_READY: {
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
					actions: assign({
						qrBillStatus: () => 'error' as const,
						qrBillError: ({ event }) => event.message,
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
				STRIPE_CHECKOUT_READY: { actions: 'assignStripeCheckoutReady' },
				STRIPE_CHECKOUT_ERROR: { actions: 'assignStripeCheckoutError' },
				STRIPE_CHECKOUT_RETRY: {
					actions: assign({
						stripeCheckoutStatus: () => 'loading' as const,
						stripeCheckoutError: () => null,
						stripeClientSecret: () => null,
						stripeCheckoutSessionId: () => null,
						stripePublishableKey: () => null,
					}),
				},
				STRIPE_CHECKOUT_BACK: {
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
