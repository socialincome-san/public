import { isWebsiteCurrency, type WebsiteCurrency } from '@/lib/i18n/utils';
import { isValidPaybackRequest } from '../../payback/payback-link';
import type {
	Cadence,
	DonationAmountContext,
	OneTimePlanChoice,
	PaybackRequest,
	PaymentMethod,
	PlanTier,
	PresetAmount,
} from '../../utils/donation-amount';

export const STRIPE_CHECKOUT_SESSION_ID_PARAM = 'donation_checkout_session_id';

const STORAGE_KEY_PREFIX = 'donation-wizard:stripe-checkout:';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isNullableNumber = (value: unknown): value is number | null =>
	value === null || (typeof value === 'number' && Number.isFinite(value));

const isPresetAmount = (value: unknown): value is PresetAmount | 'other' =>
	value === 25 || value === 50 || value === 100 || value === 'other';

const isNullablePresetAmount = (value: unknown): value is PresetAmount | 'other' | null =>
	value === null || isPresetAmount(value);

const isCadence = (value: unknown): value is Cadence => value === 'monthly' || value === 'one-time';

const isPlanTier = (value: unknown): value is PlanTier => value === '1x' || value === '2x';

const isPaymentMethod = (value: unknown): value is PaymentMethod => value === 'qr' || value === 'online';

const isOneTimePlanChoice = (value: unknown): value is OneTimePlanChoice => value === 'one-time' || value === 'monthly-half';

const isOptionalPaybackRequest = (value: unknown): value is PaybackRequest | undefined =>
	value === undefined || (isRecord(value) && isValidPaybackRequest({ amount: value.amount, name: value.name }));

const getStorageKey = (sessionId: string): string => `${STORAGE_KEY_PREFIX}${sessionId}`;

export const parseStoredContext = (value: unknown, fallbackCurrency?: WebsiteCurrency): DonationAmountContext | null => {
	if (!isRecord(value)) {
		return null;
	}

	const {
		// Contexts stored before the wizard tracked its own currency have none.
		currency = fallbackCurrency,
		monthlyIncome,
		selectedAmount,
		customAmount,
		cadence,
		selectedTier,
		paymentMethod,
		chargeMonthlyHalfOfOneTimeAmount,
		coverTransactionCosts,
		oneTimePlanChoice,
		returnsToOneTimePlanStep,
		campaignId,
		payback,
	} = value;

	if (
		typeof currency !== 'string' ||
		!isWebsiteCurrency(currency) ||
		!isNullableNumber(monthlyIncome) ||
		!isNullablePresetAmount(selectedAmount) ||
		!isNullableNumber(customAmount) ||
		!isCadence(cadence) ||
		!isPlanTier(selectedTier) ||
		!isPaymentMethod(paymentMethod) ||
		typeof chargeMonthlyHalfOfOneTimeAmount !== 'boolean' ||
		typeof coverTransactionCosts !== 'boolean' ||
		!isOneTimePlanChoice(oneTimePlanChoice) ||
		typeof returnsToOneTimePlanStep !== 'boolean' ||
		(campaignId !== undefined && typeof campaignId !== 'string') ||
		!isOptionalPaybackRequest(payback)
	) {
		return null;
	}

	return {
		currency,
		monthlyIncome,
		selectedAmount,
		customAmount,
		cadence,
		selectedTier,
		paymentMethod,
		chargeMonthlyHalfOfOneTimeAmount,
		coverTransactionCosts,
		oneTimePlanChoice,
		returnsToOneTimePlanStep,
		campaignId,
		payback,
	};
};

/** A donation saved as JSON, or `null` when it is missing or no longer valid. */
const parseStoredDonation = (value: string | null, fallbackCurrency?: WebsiteCurrency): DonationAmountContext | null => {
	if (!value) {
		return null;
	}

	try {
		const parsed: unknown = JSON.parse(value);

		return parseStoredContext(parsed, fallbackCurrency);
	} catch {
		return null;
	}
};

export const buildStripeCheckoutReturnPath = (): string | undefined => {
	if (typeof window === 'undefined') {
		return undefined;
	}

	return window.location.pathname;
};

export const storeStripeCheckoutContext = (sessionId: string, context: DonationAmountContext): void => {
	if (typeof window === 'undefined') {
		return;
	}

	try {
		window.sessionStorage.setItem(getStorageKey(sessionId), JSON.stringify(context));
	} catch {
		// Storage is blocked: the payment still goes through, onboarding then starts from the website's defaults.
	}
};

export const readStoredStripeCheckoutContext = (
	sessionId: string,
	fallbackCurrency: WebsiteCurrency,
): DonationAmountContext | null => {
	if (typeof window === 'undefined') {
		return null;
	}

	try {
		return parseStoredDonation(window.sessionStorage.getItem(getStorageKey(sessionId)), fallbackCurrency);
	} catch {
		return null;
	}
};

export const clearStoredStripeCheckoutContext = (sessionId: string): void => {
	if (typeof window === 'undefined') {
		return;
	}

	try {
		window.sessionStorage.removeItem(getStorageKey(sessionId));
	} catch {
		// Storage is blocked, so nothing was stored.
	}
};
