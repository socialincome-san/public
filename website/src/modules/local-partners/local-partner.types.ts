import type { CountryCode, Gender } from '@/generated/prisma/enums';

type ContactPhone = {
	id: string;
	number: string;
	hasWhatsApp: boolean;
	createdAt: Date;
	updatedAt: Date | null;
};

type ContactAddress = {
	id: string;
	street: string;
	number: string;
	city: string;
	zip: string;
	country: CountryCode | null;
	createdAt: Date;
	updatedAt: Date | null;
};

export type LocalPartnerTableViewRow = {
	id: string;
	name: string;
	contactPerson: string;
	email: string | null;
	firebaseAuthUserId: string;
	contactNumber: string | null;
	focuses: string;
	recipientsCount: number;
	candidatesCount: number;
	createdAt: Date;
	country: CountryCode | null;
};

export type LocalPartnerTableQuery = {
	page: number;
	pageSize: number;
	search: string;
	sortBy?: string;
	sortDirection?: 'asc' | 'desc';
	focusId?: string;
};

export type LocalPartnerPaginatedTableView = {
	tableRows: LocalPartnerTableViewRow[];
	totalCount: number;
};

export type LocalPartnerPayload = {
	id: string;
	name: string;
	slug: string;
	focuses: string[];
	contact: {
		id: string;
		firstName: string;
		lastName: string;
		callingName: string | null;
		email: string | null;
		gender: Gender | null;
		language: string | null;
		dateOfBirth: Date | null;
		profession: string | null;
		phone: ContactPhone | null;
		address: ContactAddress | null;
	};
};

export type LocalPartnerOption = {
	id: string;
	name: string;
};

export type LocalPartnerMessagingTarget = {
	contactId: string;
	contact: {
		phone: {
			number: string;
			hasWhatsApp: boolean;
		} | null;
	};
};

type PublicLocalPartnerStats = {
	assignedRecipientsCount: number;
	waitingRecipientsCount: number;
};

export type PublicLocalPartnerStatsMap = Record<string, PublicLocalPartnerStats>;

type PublicLocalPartnerOverviewStats = {
	recipientsCount: number;
	candidatesCount: number;
	/** Had recipients in programs, and all of those programs are concluded */
	isConcluded: boolean;
};

export type PublicLocalPartnerOverviewStatsMap = Record<string, PublicLocalPartnerOverviewStats>;

export type PublicProgramLocalPartner = {
	id: string;
	name: string;
	slug: string;
};

export type LocalPartnerDashboardStats = {
	recipientsCount: number;
	completedSurveysCount: number;
};

export type LocalPartnerProgramSummary = {
	programId: string;
	title: string;
	storyblokSlug: string;
	recipientsCount: number;
	isConcluded: boolean;
	isFundraising: boolean;
};

export type LocalPartnerPrograms = {
	programs: LocalPartnerProgramSummary[];
	programCount: number;
	recipientsTotal: number;
	isPartnerScoped: boolean;
	candidates: LocalPartnerCandidates;
};

export type LocalPartnerCandidates = {
	count: number;
	/** False when the partner has no candidates and the count covers all local partners */
	isPartnerScoped: boolean;
};

export type LocalPartnerSession = {
	type: 'local-partner';
	id: string;
	name: string;
	focuses: string[];
	gender: Gender | null;
	email: string | null;
	firstName: string | null;
	lastName: string | null;
	language: string | null;
	street: string | null;
	number: string | null;
	city: string | null;
	zip: string | null;
	country: CountryCode | null;
};

export const LOCAL_PARTNER_CACHE_TAG = 'local-partners';
