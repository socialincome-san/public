import type {
	CountryCode,
	Currency,
	Gender,
	PayoutInterval,
	PayoutStatus,
	ProgramPermission,
	RecipientReviewAction,
} from '@/generated/prisma/enums';
export const OBFUSCATED_SENTINEL = 'OBFUSCATED';

export type UnassignedRecipientCountry = {
	contactCountry: CountryCode | null;
	localPartnerCountry: CountryCode | null;
};

export type RecipientPayload = {
	id: string;
	startDate: Date | null;
	suspendedAt: Date | null;
	suspensionReason: string | null;
	interruptedAt: Date | null;
	interruptionComment: string | null;
	successorName: string | null;
	termsAccepted: boolean;
	localPartner: {
		id: string;
		name: string;
	};
	program: {
		id: string;
		name: string;
	} | null;
	contact: RecipientContact;
	paymentInformation: RecipientPaymentInformation | null;
};

export type RecipientOption = {
	id: string;
	fullName: string;
};

export type RecipientFormOptions = {
	programs: { id: string; name: string }[];
	localPartner: { id: string; name: string }[];
};

export type RecipientProgramAssignment = {
	id: string;
	programId: string | null;
	localPartnerId: string;
};

export type RecipientMonthlySummarySource = {
	newRecipientCount: number;
	recipients: {
		programId: string | null;
		startDate: Date | null;
		suspendedAt: Date | null;
		interruptedAt: Date | null;
		program: {
			programDurationInMonths: number;
			payoutInterval: PayoutInterval;
			country: { isoCode: CountryCode };
		} | null;
		localPartner: { name: string };
		payouts: { status: PayoutStatus }[];
	}[];
};

export type PayoutProcessRecipient = {
	id: string;
	startDate: Date | null;
	suspendedAt: Date | null;
	interruptedAt: Date | null;
	contact: {
		firstName: string;
		lastName: string;
	};
	paymentInformation: {
		code: string | null;
		phone: { number: string } | null;
		mobileMoneyProvider: { name: string } | null;
	} | null;
	program: {
		payoutPerInterval: number;
		payoutCurrency: Currency;
		payoutCountryCode: CountryCode;
		programDurationInMonths: number;
		payoutInterval: PayoutInterval;
	};
	payouts: {
		paymentAt: Date;
		status: PayoutStatus;
	}[];
};

type RecipientMessagingPhone = {
	number: string;
	hasWhatsApp: boolean;
};

export type RecipientMessagingTarget = {
	contactId: string;
	contact: {
		phone: RecipientMessagingPhone | null;
	};
	paymentInformation: {
		phone: RecipientMessagingPhone | null;
	} | null;
};

export type SurveyRecipientOption = {
	id: string;
	programId: string | null;
	startDate: Date | null;
	contact: {
		firstName: string;
		lastName: string;
	};
	program: {
		name: string;
	} | null;
};

export type RecipientLifecycleStatus = 'future' | 'active' | 'suspended' | 'interrupted' | 'completed';

export type RecipientLifecycleStatusInput = {
	startDate: Date | null;
	suspendedAt: Date | null;
	interruptedAt: Date | null;
	paidOrConfirmedCount: number;
	programDurationInMonths: number;
	payoutInterval: PayoutInterval;
	nowDate: Date;
};

export type RecipientLifecycleStatusFromExpectedIntervalsInput = {
	startDate: Date | null;
	suspendedAt: Date | null;
	interruptedAt: Date | null;
	paidOrConfirmedCount: number;
	expectedIntervals: number;
	nowDate: Date;
};

export type RecipientStatusBreakdown = {
	activeCount: number;
	formerCount: number;
	suspendedCount: number;
	newCount: number;
	waitlistedCount: number;
	totalCount: number;
};

export type RecipientStatusBreakdownScope =
	{ programId: string } | { countryIsoCode: CountryCode } | { localPartnerSlug: string };

export const RECIPIENT_CACHE_TAG = 'recipients';

export type RecipientFilterOption = {
	id: string;
	name: string;
};

export type RecipientTableViewRow = {
	id: string;
	firebaseAuthUserId: string;
	country: CountryCode | null;
	firstName: string;
	lastName: string;
	paymentCode: string | null;
	dateOfBirth: Date | typeof OBFUSCATED_SENTINEL | null;
	startDate: Date | null;
	localPartnerName: string | null;
	suspendedAt: Date | null;
	suspensionReason: string | null;
	interruptedAt: Date | null;
	programId: string | null;
	programName: string | null;
	payoutsReceived: number;
	payoutsTotal: number;
	payoutsProgressPercent: number;
	createdAt: Date;
	status: RecipientLifecycleStatus;
};

export type RecipientTableQuery = {
	page: number;
	pageSize: number;
	search: string;
	sortBy?: string;
	sortDirection?: 'asc' | 'desc';
	programId?: string;
	recipientStatus?: string;
	reviewStatus?: string;
	localPartnerId?: string;
};

export type RecipientProgramFilterOption = {
	id: string;
	name: string;
};

export type RecipientPaginatedTableView = {
	tableRows: RecipientTableViewRow[];
	totalCount: number;
	permission: ProgramPermission;
	programFilterOptions: RecipientProgramFilterOption[];
	localPartnerFilterOptions: { id: string; name: string }[];
};

export type PublicRecipientTableViewRow = {
	country: CountryCode | null;
	firstName: string;
	lastName: string;
	dateOfBirth: Date | typeof OBFUSCATED_SENTINEL | null;
	startDate: Date | null;
	localPartnerName: string | null;
	payoutsProgressPercent: number;
	createdAt: Date;
	status: RecipientLifecycleStatus;
};

export type PublicRecipientTableView = {
	tableRows: PublicRecipientTableViewRow[];
	totalCount: number;
};

export type UpcomingOnboardingTableViewRow = {
	id: string;
	recipientName: string;
	programId: string;
	programName: string;
	localPartnerName: string;
	communicationPhoneNumber: string | null;
	startDate: Date;
	daysUntilStart: number;
	createdAt: Date;
};

export type RecipientUpcomingOnboardingPaginatedTableView = {
	tableRows: UpcomingOnboardingTableViewRow[];
	totalCount: number;
	programFilterOptions: RecipientProgramFilterOption[];
};

export type RecipientWithPaymentInfo = {
	id: string;
	legacyFirestoreId: string | null;
	contactId: string;
	startDate: Date | null;
	suspendedAt: Date | null;
	suspensionReason: string | null;
	interruptedAt: Date | null;
	successorName: string | null;
	termsAccepted: boolean;
	paymentInformationId: string | null;
	programId: string | null;
	localPartnerId: string;
	createdAt: Date;
	updatedAt: Date | null;
	contact: RecipientContactRecord;
	paymentInformation: RecipientPaymentInformationRecord | null;
	program: RecipientProgramRecord | null;
	localPartner: RecipientLocalPartnerRecord;
};

type RecipientContact = {
	id: string;
	firstName: string;
	lastName: string;
	callingName: string | null;
	email: string | null;
	gender: Gender | null;
	language: string | null;
	dateOfBirth: Date | null;
	profession: string | null;
	phone: RecipientPhone | null;
	address: RecipientAddress | null;
};

type RecipientPaymentInformation = {
	id: string;
	code: string | null;
	mobileMoneyProvider: { id: string; name: string } | null;
	phone: RecipientPhone | null;
};

type RecipientPhone = {
	id: string;
	number: string;
	hasWhatsApp: boolean;
	createdAt: Date;
	updatedAt: Date | null;
};

type RecipientAddress = {
	id: string;
	street: string;
	number: string;
	city: string;
	zip: string;
	country: CountryCode;
	createdAt: Date;
	updatedAt: Date | null;
};

type RecipientContactRecord = Omit<RecipientContact, 'address'> & {
	phoneId: string | null;
	isInstitution: boolean;
	createdAt: Date;
	updatedAt: Date | null;
};

type RecipientPaymentInformationRecord = RecipientPaymentInformation & {
	mobileMoneyProviderId: string | null;
	phoneId: string | null;
	createdAt: Date;
	updatedAt: Date | null;
	mobileMoneyProvider: {
		id: string;
		name: string;
		payoutProcess: string | null;
		parentId: string | null;
		createdAt: Date;
		updatedAt: Date | null;
	} | null;
};

type RecipientProgramRecord = {
	id: string;
	name: string;
	slug: string;
	amountOfRecipientsForStart: number | null;
	coveredByReserves: boolean;
	programDurationInMonths: number;
	payoutPerInterval: { toJSON: () => string; toString: () => string };
	payoutInterval: PayoutInterval;
	targetProfiles: string[];
	countryId: string;
	country: {
		isoCode: string;
		currency: Currency;
	};
	createdAt: Date;
	updatedAt: Date | null;
};

type RecipientLocalPartnerRecord = {
	id: string;
	accountId: string;
	legacyFirestoreId: string | null;
	name: string;
	slug: string;
	contactId: string;
	createdAt: Date;
	updatedAt: Date | null;
	contact: RecipientContactRecord;
};

export const RECIPIENT_REVIEW_NOTE_MIN_LENGTH = 20;
export const RECIPIENT_REVIEW_NOTE_MAX_LENGTH = 2000;

export type RecipientReviewReason =
	| { type: 'too-many-payouts'; payoutCount: number; expectedPayoutCount: number; since: Date }
	| { type: 'manual-flag'; note: string | null; authorName: string | null; since: Date | null };

type RecipientReviewNoteView = {
	id: string;
	action: RecipientReviewAction;
	text: string;
	authorName: string;
	createdAt: Date;
};

export type NeedsAttentionSource = 'automatic' | 'manual' | 'automatic-and-manual';

/** `resolved`: was on the list and has been unflagged since. */
export type NeedsAttentionStatus = 'open' | 'resolved';

/** One stretch on the needs attention list, from being flagged until the unflag that resolved it. */
type RecipientReviewCase = {
	id: string;
	status: NeedsAttentionStatus;
	reasons: RecipientReviewReason[];
	/** Null for a manual flag that has no note, e.g. from before notes existed */
	openedAt: Date | null;
	/** Notes written while the case was open, newest first; the flag note is in `reasons` */
	notes: RecipientReviewNoteView[];
	resolution: RecipientReviewNoteView | null;
};

export type RecipientReviewHistoryEntry =
	{ type: 'case'; reviewCase: RecipientReviewCase } | { type: 'note'; note: RecipientReviewNoteView };

/** Empty `reasons` means the recipient is not on the needs attention list. */
export type RecipientReview = {
	reasons: RecipientReviewReason[];
	/** Newest first */
	history: RecipientReviewHistoryEntry[];
};

export type NeedsAttentionTableViewRow = {
	id: string;
	recipientName: string;
	programId: string;
	programName: string;
	localPartnerId: string;
	localPartnerName: string;
	status: NeedsAttentionStatus;
	source: NeedsAttentionSource;
	/** For resolved rows, the reasons that were resolved. */
	reasons: RecipientReviewReason[];
	payoutsReceived: number;
	payoutsTotal: number;
	since: Date | null;
	resolvedAt: Date | null;
	resolvedByName: string | null;
};

export type NeedsAttentionTableView = {
	tableRows: NeedsAttentionTableViewRow[];
	totalCount: number;
	/** The page shown: the last one if the requested page is past the end */
	page: number;
	programFilterOptions: RecipientProgramFilterOption[];
	localPartnerFilterOptions: { id: string; name: string }[];
};
