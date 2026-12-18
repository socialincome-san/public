import { generateFirebaseSignInLink, isFirebaseAuthEmulated } from '@/integrations/firebase/firebase-auth.integration';
import { getWebsiteBasePath, type WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { countRecentNotifications, sendNotification } from '@/modules/mail/mail.service';
import type { EmailLanguage } from '@/modules/mail/mail.types';
import type { SendLoginLinkInput } from './auth.schemas';
import { RETURN_TO_PARAM } from './auth.types';

const LOGIN_LINK_LIMIT = 3;
const LOGIN_LINK_WINDOW_MS = 15 * 60 * 1000;

const emailLanguages: Record<WebsiteLanguage, EmailLanguage> = { de: 'de', en: 'en', fr: 'fr', it: 'it', kri: 'en' };

// Anyone can request a link for any address. The result never tells whether the address has an account,
// and a request above the limit succeeds without an email.
export const sendLoginLink = async (input: SendLoginLinkInput, origin: string): Promise<Result<void>> => {
	try {
		const recentResult = await countRecentNotifications(
			'magic-login-link',
			input.email,
			new Date(Date.now() - LOGIN_LINK_WINDOW_MS),
		);
		if (!recentResult.success) {
			return resultFail(recentResult.error);
		}
		if (recentResult.data >= LOGIN_LINK_LIMIT) {
			console.warn('Login link limit reached');

			return resultOk(undefined);
		}

		// The login form tells the person the link is on its way whatever happens, so only the alert shows a failure.
		const linkResult = await generateFirebaseSignInLink(input.email, buildContinueUrl(input, origin));
		if (!linkResult.success) {
			sendSlackAlert('Could not create a login link', { error: linkResult.error });

			return resultFail(linkResult.error);
		}

		// The emulator no longer logs a link it hands to the server, and nobody but this machine can use it.
		if (isFirebaseAuthEmulated()) {
			console.info('Login link from the Firebase Auth emulator', { email: input.email, link: linkResult.data });

			return resultOk(undefined);
		}

		const sendResult = await sendNotification({
			type: 'magic-login-link',
			data: { loginUrl: linkResult.data },
			to: { email: input.email, language: emailLanguages[input.websiteBasePath.lang] },
		});

		if (!sendResult.success) {
			sendSlackAlert('Could not send a login link email', { error: sendResult.error });

			return resultFail(sendResult.error);
		}

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not send login link', { error });

		return resultFail('Could not send login link');
	}
};

// The email address is part of the URL on purpose: the link may be opened in another browser than the one
// that asked for it, which then has no other way to know the address.
const buildContinueUrl = (input: SendLoginLinkInput, origin: string): string => {
	const { lang, currency } = input.websiteBasePath;
	const url = new URL(`${getWebsiteBasePath(lang, currency)}/auth/confirm-login`, origin);
	url.searchParams.set('email', input.email);
	if (input.returnTo) {
		url.searchParams.set(RETURN_TO_PARAM, input.returnTo);
	}

	const claimIds = [...new Set(input.claimIds)];
	if (claimIds.length > 0) {
		url.searchParams.set('campaigns', claimIds.join(','));
	}

	return url.toString();
};
