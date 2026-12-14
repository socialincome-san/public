import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import { DONATION_CUSTOM_AMOUNT_MIN, PAYBACK_AMOUNT_MAX, type PaybackRequest } from '../utils/donation-amount';
import type { ActiveDonationWizardStep } from '../wizard/get-active-wizard-step';

const AMOUNT_PARAM = 'amount';
const NAME_PARAM = 'name';
const CURRENCY_PARAM = 'currency';
const PAYBACK_PARAMS = [AMOUNT_PARAM, NAME_PARAM, CURRENCY_PARAM];
export const PAYBACK_NAME_MAX_LENGTH = 40;

export const PAYBACK_AUDIENCES = ['individuals', 'companies'] as const;
export type PaybackAudience = (typeof PAYBACK_AUDIENCES)[number];

/** The donate page that `/payback/<audience>` shows: a link to it can carry its own preview title. */
export const PAYBACK_DONATE_PATH_TAILS: Record<PaybackAudience, string> = {
	individuals: 'get-involved/individuals/donate',
	companies: 'get-involved/companies/donate',
};

export const isPaybackAudience = (value: string): value is PaybackAudience =>
	PAYBACK_AUDIENCES.some((audience) => audience === value);

// Whole amounts only, like the amount field of the wizard.
export const parsePaybackAmount = (text: string): number | null => {
	if (!/^\d+$/.test(text)) {
		return null;
	}
	const amount = Number(text);

	return amount >= DONATION_CUSTOM_AMOUNT_MIN && amount <= PAYBACK_AMOUNT_MAX ? amount : null;
};

// Only what a name needs, so a link cannot put a message such as payment details in the title of our page.
const PAYBACK_NAME_PATTERN = /^\p{L}[\p{L}\p{M} .'’-]*$/u;

export const toPaybackName = (text: string | null | undefined): string | null => {
	// By code point, so a cut never leaves half of a letter outside the Basic Multilingual Plane
	const name = Array.from(text?.trim() ?? '')
		.slice(0, PAYBACK_NAME_MAX_LENGTH)
		.join('')
		.trim();

	return PAYBACK_NAME_PATTERN.test(name) ? name : null;
};

/**
 * The payback request of a link such as `…/chf/payback/individuals?amount=50&currency=CHF&name=Mike`, or `null`
 * without a valid amount. The amount only means something in the currency the link was made for, and the currency
 * of the page can change while the query stays (locale switcher, a link without currency segment), so a link for
 * another currency is ignored rather than charged in the page's currency.
 */
export const parsePaybackRequest = (params: URLSearchParams, currency: WebsiteCurrency): PaybackRequest | null => {
	const amount = parsePaybackAmount(params.get(AMOUNT_PARAM)?.trim() ?? '');
	if (amount === null || params.get(CURRENCY_PARAM) !== currency) {
		return null;
	}

	return { amount, name: toPaybackName(params.get(NAME_PARAM)) };
};

/** A payback restored from storage, held to the same rules as one read from a link. */
export const isValidPaybackRequest = (value: { amount: unknown; name: unknown }): value is PaybackRequest =>
	typeof value.amount === 'number' &&
	parsePaybackAmount(String(value.amount)) === value.amount &&
	(value.name === null || (typeof value.name === 'string' && toPaybackName(value.name) === value.name));

const PAYBACK_SETTLED_STEPS = new Set<ActiveDonationWizardStep | null>([
	'stepQrBill',
	'stepOnboardingPersonal',
	'stepOnboardingReferral',
	'stepThankYou',
]);

/** Paid by card or billed by QR: from here on, reloading the link must not offer the same payback again. */
export const isPaybackSettledStep = (step: ActiveDonationWizardStep | null): boolean => PAYBACK_SETTLED_STEPS.has(step);

/** The URL without the payback request, or `null` when it has none. */
export const removePaybackParams = (url: URL): URL | null => {
	if (!PAYBACK_PARAMS.some((param) => url.searchParams.has(param))) {
		return null;
	}
	const next = new URL(url);
	PAYBACK_PARAMS.forEach((param) => next.searchParams.delete(param));

	return next;
};

type PaybackLinkOptions = PaybackRequest & {
	language: WebsiteLanguage;
	currency: WebsiteCurrency;
	audience: PaybackAudience;
};

export const buildPaybackLink = ({ language, currency, audience, amount, name }: PaybackLinkOptions): string => {
	const params = new URLSearchParams({ [AMOUNT_PARAM]: String(amount), [CURRENCY_PARAM]: currency });
	const validName = toPaybackName(name);
	if (validName) {
		params.set(NAME_PARAM, validName);
	}

	return `${WEBSITE_ORIGIN}${getWebsitePublicPath(language, currency, `payback/${audience}`)}?${params}`;
};
