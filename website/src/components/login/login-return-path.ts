export const RETURN_TO_PARAM = 'returnTo';

// Firebase may wrap our continue URL in its own link, so the parameter can sit in either one.
// Resolving it against the login page's origin rejects `//host`, `/\host` and tab tricks that leave the site.
export const getReturnPathFromLoginUrl = (url: string): string | null => {
	const loginUrl = new URL(url);
	const continueUrl = loginUrl.searchParams.get('continueUrl');
	const returnTo =
		loginUrl.searchParams.get(RETURN_TO_PARAM) ??
		(continueUrl ? new URL(continueUrl).searchParams.get(RETURN_TO_PARAM) : null);
	if (!returnTo?.startsWith('/')) {
		return null;
	}

	const target = new URL(returnTo, loginUrl.origin);

	return target.origin === loginUrl.origin ? `${target.pathname}${target.search}${target.hash}` : null;
};
