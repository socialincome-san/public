import { readPendingClaimIds } from '@/components/campaign/campaign-submission/pending-claim-ids';
import { sendLoginLinkAction } from '@/modules/auth/auth.actions';

const mergeClaimIds = (storedClaimIds: string[], claimId?: string): string[] => {
	const trimmed = claimId?.trim();
	if (!trimmed || storedClaimIds.includes(trimmed)) {
		return storedClaimIds;
	}

	return [...storedClaimIds, trimmed];
};

export const sendMagicLoginLink = async (input: {
	email: string;
	websiteBasePath: string;
	claimId?: string;
	// Path to land on after the login instead of the dashboard
	returnTo?: string;
}): Promise<void> => {
	const result = await sendLoginLinkAction({
		email: input.email,
		websiteBasePath: input.websiteBasePath,
		claimIds: mergeClaimIds(readPendingClaimIds(), input.claimId),
		returnTo: input.returnTo,
	});
	if (!result.success) {
		throw new Error(result.error);
	}
};
