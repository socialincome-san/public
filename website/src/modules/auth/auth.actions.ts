'use server';

import { getWebsiteBasePath } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { SESSION_COOKIE_NAME } from '@/modules/auth/auth.types';
import { getCurrentSessions, getCurrentUser, getSessionByType } from '@/modules/auth/session.service';
import type { UserSession } from '@/modules/users/user.types';
import { cookies, headers } from 'next/headers';
import { sendLoginLinkSchema, sessionIdTokenSchema, websiteLocaleSchema } from './auth.schemas';
import { createSessionCookie } from './auth.service';
import { sendLoginLink } from './login-link.service';

export const createSessionAction = async (input: unknown): Promise<Result<boolean>> => {
	const inputResult = sessionIdTokenSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('missing-id-token');
	}

	const sessionCookieResult = await createSessionCookie(inputResult.data);
	if (!sessionCookieResult.success) {
		return resultFail(sessionCookieResult.error);
	}

	try {
		(await cookies()).set({
			name: SESSION_COOKIE_NAME,
			value: sessionCookieResult.data.value,
			httpOnly: true,
			secure: IS_PRODUCTION,
			sameSite: 'lax',
			path: '/',
			maxAge: sessionCookieResult.data.maxAge,
		});

		return resultOk(true);
	} catch (error) {
		console.error('Could not set session cookie', { error });

		return resultFail('Could not create session cookie');
	}
};

// The link leads back to the site it was requested on. Next.js only runs an action whose Origin header
// matches the host, and Firebase rejects domains that are not authorized for the project.
export const sendLoginLinkAction = async (input: unknown): Promise<Result<void>> => {
	const inputResult = sendLoginLinkSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('invalid-login-link-request');
	}

	const origin = (await headers()).get('origin') ?? process.env.BASE_URL;
	if (!origin) {
		return resultFail('Could not send login link');
	}

	return sendLoginLink(inputResult.data, origin);
};

export const logoutAction = async (): Promise<Result<boolean>> => {
	try {
		(await cookies()).set({
			name: SESSION_COOKIE_NAME,
			value: '',
			httpOnly: true,
			secure: IS_PRODUCTION,
			sameSite: 'lax',
			path: '/',
			maxAge: 0,
		});

		return resultOk(true);
	} catch (error) {
		console.error('Could not clear session cookie', { error });

		return resultFail('logout-failed');
	}
};

export const getIsAuthenticatedUserAction = async (): Promise<Result<boolean>> => {
	const sessionResult = await getSessionByType('user');

	return resultOk(sessionResult.success);
};

export const getCurrentUserAction = async (): Promise<Result<UserSession | null>> => getCurrentUser();

// Website paths keep the language and currency of the page the visitor logged in on.
export const getRedirectPathAfterLoginAction = async (locale: unknown): Promise<Result<string>> => {
	const localeResult = websiteLocaleSchema.safeParse(locale);
	const websiteBasePath = localeResult.success ? getWebsiteBasePath(localeResult.data.lang, localeResult.data.currency) : '';
	const sessionsResult = await getCurrentSessions();
	const session = sessionsResult.success ? sessionsResult.data[0] : undefined;

	if (session?.type === 'user') {
		return resultOk('/portal');
	}
	if (session?.type === 'contributor') {
		return resultOk(`${websiteBasePath}/dashboard/subscriptions`);
	}
	if (session?.type === 'local-partner') {
		return resultOk('/partner-space/recipients');
	}

	return resultOk(websiteBasePath || '/');
};

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
