import { getIndirectBeneficiaryCount } from '@/components/program/indirect-beneficiaries';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import {
	AVERAGE_MONTHLY_INCOME_MAX,
	AVERAGE_MONTHLY_INCOME_MIN,
	AVERAGE_MONTHLY_INCOME_STEP,
} from '@/modules/countries/country.types';
import { ONLINE_TRANSACTION_FEE_RATE } from '@/modules/subscriptions/subscription.types';

export type PresetAmount = 25 | 50 | 100;
export type Cadence = 'monthly' | 'one-time';
export type PlanTier = '1x' | '2x';
export type PaymentMethod = 'qr' | 'online';
export type OneTimePlanChoice = 'one-time' | 'monthly-half';

export const DONATION_MONTHLY_INCOME_MIN = 50;
export const DONATION_MONTHLY_INCOME_MAX = 1000_000;
export const DONATION_CUSTOM_AMOUNT_MIN = 1;
export const DONATION_CUSTOM_AMOUNT_MAX = 1000_000;
export const CUSTOM_AMOUNT_QUICK_PICKS = [40, 60, 100];

const roundAmount = (amount: number): number => Math.round(amount * 100) / 100;

export const getOnlineTransactionCost = (baseAmount: number): number =>
	baseAmount <= 0 ? 0 : roundAmount(baseAmount * ONLINE_TRANSACTION_FEE_RATE);

const getAmountWithTransactionCostCoverage = (baseAmount: number): number =>
	roundAmount(baseAmount + getOnlineTransactionCost(baseAmount));

export type DonationAmountContext = {
	currency: WebsiteCurrency;
	monthlyIncome: number | null;
	selectedAmount: PresetAmount | 'other' | null;
	customAmount: number | null;
	cadence: Cadence;
	selectedTier: PlanTier;
	paymentMethod: PaymentMethod;
	chargeMonthlyHalfOfOneTimeAmount: boolean;
	coverTransactionCosts: boolean;
	oneTimePlanChoice: OneTimePlanChoice;
	returnsToOneTimePlanStep: boolean;
	campaignId?: string;
	// Opened from a payback link: a fixed one-time amount, with the option to add a little extra
	payback?: PaybackRequest;
};

export type PaybackRequest = {
	amount: number;
	name: string | null;
};

// Rounded up, so even the smallest amounts get something extra
export const getPaybackAmountWithExtra = (amount: number): number => amount + Math.ceil(amount / 5);

// Nobody owes this much in a payback; larger links are most likely fraud
export const PAYBACK_AMOUNT_MAX = 10_000;

const normalizeInitialMonthlyIncome = (monthlyIncome: number | null | undefined): number => {
	if (monthlyIncome === null || monthlyIncome === undefined || !Number.isFinite(monthlyIncome)) {
		return 5000;
	}

	const clamped = Math.min(AVERAGE_MONTHLY_INCOME_MAX, Math.max(AVERAGE_MONTHLY_INCOME_MIN, monthlyIncome));

	return Math.round(clamped / AVERAGE_MONTHLY_INCOME_STEP) * AVERAGE_MONTHLY_INCOME_STEP;
};

export const getInitialDonationContext = (
	currency: WebsiteCurrency,
	monthlyIncome?: number | null,
): DonationAmountContext => ({
	currency,
	monthlyIncome: normalizeInitialMonthlyIncome(monthlyIncome),
	selectedAmount: null,
	customAmount: null,
	cadence: 'monthly',
	selectedTier: '1x',
	paymentMethod: 'qr',
	chargeMonthlyHalfOfOneTimeAmount: false,
	coverTransactionCosts: true,
	oneTimePlanChoice: 'one-time',
	returnsToOneTimePlanStep: false,
	campaignId: undefined,
	payback: undefined,
});

/**
 * What the Apple Pay or Google Pay button of the donation form charges: the form's amount, always monthly. It skips
 * the wizard's step for covering transaction costs, so these stay off.
 */
export const getFormWalletDonation = (
	currency: WebsiteCurrency,
	amount: Pick<DonationAmountContext, 'monthlyIncome' | 'selectedAmount' | 'customAmount'>,
	campaignId?: string,
): DonationAmountContext => ({
	...getInitialDonationContext(currency),
	...amount,
	campaignId,
	cadence: 'monthly',
	paymentMethod: 'online',
	coverTransactionCosts: false,
});

export const getOnePercentAmount = (monthlyIncome: number | null): number =>
	monthlyIncome === null || monthlyIncome < 1 ? 0 : Math.round(monthlyIncome / 100);

export const resolveAmount = (context: DonationAmountContext): number | null => {
	if (context.selectedAmount === 'other') {
		if (
			context.customAmount === null ||
			context.customAmount < DONATION_CUSTOM_AMOUNT_MIN ||
			context.customAmount > DONATION_CUSTOM_AMOUNT_MAX
		) {
			return null;
		}

		return context.customAmount;
	}

	if (context.selectedAmount !== null) {
		return context.selectedAmount;
	}

	if (
		context.monthlyIncome !== null &&
		context.monthlyIncome >= DONATION_MONTHLY_INCOME_MIN &&
		context.monthlyIncome <= DONATION_MONTHLY_INCOME_MAX
	) {
		return getOnePercentAmount(context.monthlyIncome);
	}

	return null;
};

export const getTierAmounts = (baseAmount: number): { tier1x: number; tier2x: number } => ({
	tier1x: baseAmount,
	tier2x: baseAmount * 2,
});

export const getMonthlyUpsellAmount = (oneTimeAmount: number): number => Math.max(1, Math.round(oneTimeAmount / 2));

export const getMonthlyPlanBaseAmount = (context: DonationAmountContext): number => {
	const resolved = resolveAmount(context) ?? 0;

	if (context.chargeMonthlyHalfOfOneTimeAmount) {
		return getMonthlyUpsellAmount(resolved);
	}

	return resolved;
};

const getMonthlyPlanAmount = (context: DonationAmountContext): number => {
	const baseAmount = getMonthlyPlanBaseAmount(context);
	const { tier1x, tier2x } = getTierAmounts(baseAmount);

	return context.selectedTier === '2x' ? tier2x : tier1x;
};

export const getDonationBaseAmount = (context: DonationAmountContext): number => {
	if (context.cadence === 'monthly') {
		return getMonthlyPlanAmount(context);
	}

	return resolveAmount(context) ?? 0;
};

export const getDonationDisplayAmount = (context: DonationAmountContext): number => {
	const base = getDonationBaseAmount(context);

	if (context.paymentMethod === 'online' && context.coverTransactionCosts) {
		return getAmountWithTransactionCostCoverage(base);
	}

	return base;
};

export const isAmountValid = (context: DonationAmountContext): boolean => resolveAmount(context) !== null;

export const isOnePercentPlanSelected = (context: DonationAmountContext): boolean => context.selectedAmount === null;

const SOCIAL_INCOME_MONTHLY_CHF = 30;

export const getBeneficiaryImpact = (monthlyAmount: number): { directCount: number; indirectCount: number } => {
	const directCount = Math.max(1, Math.floor(monthlyAmount / SOCIAL_INCOME_MONTHLY_CHF));

	return {
		directCount,
		indirectCount: getIndirectBeneficiaryCount(directCount),
	};
};
