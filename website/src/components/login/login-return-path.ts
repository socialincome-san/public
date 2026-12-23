import { RETURN_TO_PARAM } from '@/modules/auth/auth.types';

const parseUrl = (value: string, base?: string): URL | null => {
	try {
		return new URL(value, base);
	} catch {
		return null;
	}
};

// Firebase may wrap our continue URL in its own link, so the parameter can sit in either one.
// Resolving it against the login page's origin rejects `//host`, `/\host` and tab tricks that leave the site.
// Runs after the session exists, so a malformed link must not throw.
export const getReturnPathFromLoginUrl = (url: string): string | null => {
	const loginUrl = parseUrl(url);
	if (!loginUrl) {
		return null;
	}

	const continueUrl = loginUrl.searchParams.get('continueUrl');
	const returnTo =
		loginUrl.searchParams.get(RETURN_TO_PARAM) ??
		(continueUrl ? (parseUrl(continueUrl)?.searchParams.get(RETURN_TO_PARAM) ?? null) : null);
	if (!returnTo?.startsWith('/')) {
		return null;
	}

	const target = parseUrl(returnTo, loginUrl.origin);

	return target?.origin === loginUrl.origin ? `${target.pathname}${target.search}${target.hash}` : null;
};
