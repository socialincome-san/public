// Nothing records communities yet; on average a local partner nominates this many
const COMMUNITIES_PER_PARTNER = 1.4;

export const pickCount = (live: number | null | undefined, fallback: string | undefined) => {
	if (live !== null && live !== undefined) {
		return live;
	}
	// Editors may type a separator, as in 1,200 or 1'200
	const digits = fallback?.replace(/\D/g, '') ?? '';
	const number = Number(digits);

	return digits !== '' && number > 0 ? number : null;
};

export const pickCommunityCount = (partnerCount: number | null | undefined, fallback: string | undefined) =>
	pickCount(
		partnerCount !== null && partnerCount !== undefined ? Math.round(partnerCount * COMMUNITIES_PER_PARTNER) : null,
		fallback,
	);
