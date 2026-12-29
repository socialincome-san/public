import { TABLE_PAGE_SIZE_OPTIONS } from '@/lib/table-page-size';
import { ContributorSession } from '@/modules/contributors/contributor.types';
import type { LocalPartnerSession } from '@/modules/local-partners/local-partner.types';
import type { UserSession } from '@/modules/users/user.types';
import { ProfileFormInput } from './schemas';

export const buildDefaultValues = (session: ContributorSession | LocalPartnerSession | UserSession): ProfileFormInput => {
	const address = {
		country: session.country ?? null,
		street: session.street ?? '',
		number: session.number ?? '',
		city: session.city ?? '',
		zip: session.zip ?? '',
	};

	if (session.type === 'contributor') {
		return {
			type: 'contributor',
			firstName: session.firstName ?? '',
			lastName: session.lastName ?? '',
			email: session.email ?? '',
			language: session.language ?? 'en',
			gender: session.gender ?? undefined,
			referral: session.referral ?? undefined,
			address: address,
		};
	}

	if (session.type === 'local-partner') {
		return {
			type: 'local-partner',
			name: session.name ?? '',
			focuses: session.focuses ?? [],
			firstName: session.firstName ?? '',
			lastName: session.lastName ?? '',
			email: session.email ?? '',
			language: session.language ?? 'en',
			gender: session.gender ?? undefined,
			address,
		};
	}

	return {
		type: 'user',
		organizationId: session.activeOrganization?.id ?? '',
		tablePageSize: TABLE_PAGE_SIZE_OPTIONS.find((size) => size === session.tablePageSize),
		firstName: session.firstName ?? '',
		lastName: session.lastName ?? '',
		email: session.email ?? '',
		language: session.language ?? 'en',
		gender: session.gender ?? undefined,
		address,
	};
};
