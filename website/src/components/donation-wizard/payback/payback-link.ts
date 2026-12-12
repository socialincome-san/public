import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import { WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import { DONATION_CUSTOM_AMOUNT_MIN, PAYBACK_AMOUNT_MAX, type PaybackRequest } from '../utils/donation-amount';

const AMOUNT_PARAM = 'amount';
const NAME_PARAM = 'name';
export const PAYBACK_NAME_MAX_LENGTH = 40;

export type PaybackAudience = 'individuals' | 'companies';

/** The donate page that `/payback/<audience>` shows: a link to it can carry its own preview title. */
export const PAYBACK_DONATE_PATH_TAILS: Record<PaybackAudience, string> = {
	individuals: 'get-involved/individuals/donate',
	companies: 'get-involved/companies/donate',
};

export const isPaybackAudience = (value: string): value is PaybackAudience =>
	value === 'individuals' || value === 'companies';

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

/** The payback request of a link such as `…/donate?amount=50&name=Mike`, or `null` without a valid amount. */
export const parsePaybackRequest = (params: URLSearchParams): PaybackRequest | null => {
	const amount = parsePaybackAmount(params.get(AMOUNT_PARAM)?.trim() ?? '');
	if (amount === null) {
		return null;
	}

	return { amount, name: toPaybackName(params.get(NAME_PARAM)) };
};

type PaybackLinkOptions = PaybackRequest & {
	language: WebsiteLanguage;
	currency: WebsiteCurrency;
	audience: PaybackAudience;
};

export const buildPaybackLink = ({ language, currency, audience, amount, name }: PaybackLinkOptions): string => {
	const params = new URLSearchParams({ [AMOUNT_PARAM]: String(amount) });
	const validName = toPaybackName(name);
	if (validName) {
		params.set(NAME_PARAM, validName);
	}

	return `${WEBSITE_ORIGIN}${getWebsitePublicPath(language, currency, `payback/${audience}`)}?${params}`;
};
