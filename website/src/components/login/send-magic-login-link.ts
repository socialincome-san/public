import { readPendingClaimIds } from '@/components/campaign/campaign-submission/pending-claim-ids';
import { RETURN_TO_PARAM } from '@/components/login/login-return-path';
import { sendSignInLink, type ClientAuth } from '@/lib/firebase/client-auth';

const mergeClaimIds = (storedClaimIds: string[], claimId?: string): string[] => {
	const trimmed = claimId?.trim();
	if (!trimmed || storedClaimIds.includes(trimmed)) {
		return storedClaimIds;
	}

	return [...storedClaimIds, trimmed];
};

export const buildMagicLoginContinueUrl = (
	origin: string,
	websiteBasePath: string,
	email: string,
	claimId?: string,
	returnTo?: string,
): string => {
	const url = new URL(`${websiteBasePath}/auth/confirm-login`, origin);
	url.searchParams.set('email', email);
	if (returnTo) {
		url.searchParams.set(RETURN_TO_PARAM, returnTo);
	}

	const claimIds = mergeClaimIds(readPendingClaimIds(), claimId);
	if (claimIds.length > 0) {
		url.searchParams.set('campaigns', claimIds.join(','));
	}

	return url.toString();
};

export const sendMagicLoginLink = async (input: {
	auth: ClientAuth;
	email: string;
	websiteBasePath: string;
	origin?: string;
	claimId?: string;
	// Path to land on after the login instead of the dashboard
	returnTo?: string;
}): Promise<void> => {
	const origin = input.origin ?? (typeof window !== 'undefined' ? window.location.origin : undefined);
	if (!origin) {
		return;
	}

	const result = await sendSignInLink(
		input.auth,
		input.email,
		buildMagicLoginContinueUrl(origin, input.websiteBasePath, input.email, input.claimId, input.returnTo),
	);
	if (!result.success) {
		throw new Error(result.error);
	}
};
