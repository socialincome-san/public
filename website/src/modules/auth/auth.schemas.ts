import { Currency } from '@/generated/prisma/enums';
import { isWebsiteLanguage, parseCurrencySegment } from '@/lib/i18n/utils';
import { z } from 'zod';

export const requestOtpSchema = z.object({
	phoneNumber: z.string(),
});

export const verifyOtpSchema = z.object({
	phoneNumber: z.string(),
	otp: z.string(),
});

export const sessionIdTokenSchema = z.string().min(1, 'missing-id-token');

export const websiteLocaleSchema = z.object({
	lang: z.enum(['en', 'de', 'fr', 'it', 'kri']),
	currency: z.enum([Currency.CHF, Currency.EUR, Currency.USD]),
});

// The base path of the page the link was requested on, e.g. `/de/chf`.
const websiteBasePathSchema = z.string().transform((path, ctx) => {
	const [root, lang, currencySegment, ...rest] = path.split('/');
	const currency = parseCurrencySegment(currencySegment);
	if (root !== '' || !isWebsiteLanguage(lang) || !currency || rest.length > 0) {
		ctx.addIssue({ code: 'custom', message: 'invalid-website-base-path' });

		return z.NEVER;
	}

	return { lang, currency };
});

export const sendLoginLinkSchema = z.object({
	email: z.string().trim().email().max(320),
	websiteBasePath: websiteBasePathSchema,
	claimIds: z.array(z.string().trim().min(1).max(64)).max(20),
	// Checked again against the site's origin before the redirect (getReturnPathFromLoginUrl).
	returnTo: z.string().startsWith('/').max(2000).optional(),
});

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type SendLoginLinkInput = z.infer<typeof sendLoginLinkSchema>;
