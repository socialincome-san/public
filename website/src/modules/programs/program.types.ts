import type {
	CountryCode,
	Currency,
	PaymentEventType,
	PayoutInterval,
	PayoutStatus,
	Profile,
	ProgramPermission,
	SurveyStatus,
} from '@/generated/prisma/enums';

export type ProgramWallet = {
	id: string;
	programName: string;
	country: CountryCode;
	payoutCurrency: Currency;
	recipientsCount: number;
	totalPayoutsSum: number;
	permission: ProgramPermission;
	isReadyForFirstPayouts: boolean;
};

export type ProgramWallets = {
	wallets: ProgramWallet[];
};

export type ProgramOption = {
	id: string;
	name: string;
};

export type ProgramTableViewRow = {
	id: string;
	name: string;
	country: CountryCode;
	ownerOrganizations: string;
	operatorOrganizations: string;
	focuses: string;
	recipientsCount: number;
	createdAt: Date;
};

export type ProgramTableQuery = {
	page: number;
	pageSize: number;
	search: string;
	sortBy?: string;
	sortDirection?: 'asc' | 'desc';
	organizationId?: string;
	programPermission?: ProgramPermission;
	countryId?: string;
	focusId?: string;
};

export type ProgramPaginatedTableView = {
	tableRows: ProgramTableViewRow[];
	totalCount: number;
};

export type ProgramPayoutForecastSource = {
	programDurationInMonths: number;
	payoutPerInterval: number;
	payoutInterval: PayoutInterval;
	country: { currency: Currency };
	recipients: {
		startDate: Date | null;
		suspendedAt: Date | null;
		interruptedAt: Date | null;
		payouts: { id: string }[];
	}[];
};

export type PublicProgramDetails = {
	programId: string;
	programName: string;
	countryIsoCode: string;
	ownerOrganizationName: string | null;
	localPartners: { name: string; slug: string }[];
	mobileMoneyProviders: string[];
	operatorOrganizationName: string | null;
	targetFocuses: string[];
	amountOfRecipientsForStart: number | null;
	programDurationInMonths: number;
	payoutPerInterval: number;
	payoutCurrency: Currency;
	payoutInterval: PayoutInterval;
	hideDonationForm: boolean;
	recipientsCount: number;
	totalPayoutsCount: number;
	totalPayoutsSum: number;
	completedSurveysCount: number;
	startedAt: Date | null;
};

export type PublicPreviewProgram = {
	id: string;
	name: string;
};

type PublicProgramFilterFocus = {
	id: string;
	slug: string;
};

type PublicProgramFilterData = {
	programId: string;
	countryIsoCode: CountryCode;
	focuses: PublicProgramFilterFocus[];
	localPartnerSlugs: string[];
};

export type PublicProgramFilterDataMap = Record<string, PublicProgramFilterData>;

export type PublicProgramTargetFocus = {
	id: string;
	slug: string;
	name: string;
};

export type PublicProgramStats = {
	campaignsCount: number;
	recipientsCount: number;
	countryIsoCode: CountryCode;
	payoutCurrency: Currency;
	totalPayoutsSum: number;
	totalPayoutsSumChf: number;
	isConcluded: boolean;
};

export type PublicProgramStatsMap = Record<string, PublicProgramStats>;

export type ProgramSettingsPayload = {
	id: string;
	name: string;
	slug: string;
	countryId: string;
	country: {
		isoCode: CountryCode;
		currency: Currency;
	};
	amountOfRecipientsForStart: number | null;
	coveredByReserves: boolean;
	isConcluded: boolean;
	hideDonationForm: boolean;
	programDurationInMonths: number;
	payoutPerInterval: number;
	payoutInterval: PayoutInterval;
	targetFocuses: string[];
	targetProfiles: Profile[];
	ownerOrganizationIds: string[];
	operatorOrganizationIds: string[];
	createdAt: Date;
	updatedAt: Date | null;
	permission: ProgramPermission;
	canEdit: boolean;
};

export type ProgramFinancesDisplayAmounts = {
	currency: Currency;
	paidOutSoFar: number;
	totalProgramCosts: number;
	availableCredits: number;
};

// The amounts of the portal's finance cards, in USD at the latest rate, or in CHF when no rate is known
export type ProgramFinanceSummary = {
	currency: Currency;
	coveredByReserves: boolean;
	viaCampaigns: number;
	viaTopUps: number;
	paidFromReserves: number;
	totalFunding: number;
	availableCredits: number;
	// Full months the credits still cover, 0 when they do not cover the next payout; undefined when no warning is needed
	lowCreditMonths?: number;
	paidOutSoFar: number;
	paidOutCurrentYear: number;
	currentYear: number;
	// Both undefined when the program currency has no exchange rate
	paidOutPercent?: number;
	totalProgramCosts?: number;
};

export type ProgramDashboardStats = {
	contributedToProgramSoFarChf: number;
	contributedViaStripeChf: number;
	contributedViaWireTransferChf: number;
	contributedViaOthersChf: number;
	totalProgramCostsChf: number;
	contributionsCount: number;
	contributorsCount: number;
	averageContributionChf: number;
	fundingProgressPercent: number;
	paidOutSoFarChf: number;
	paidOutSoFarProgramCurrency: number;
	totalPayoutsCount: number;
	payoutsDoneCount: number;
	remainingPayoutsCount: number;
	remainingIntervalsCount: number;
	payoutPerInterval: number;
	payoutInterval: string;
	payoutCurrency: Currency;
	costPerIntervalChf: number;
	costPerIntervalProgramCurrency: number;
	payoutProgressPercent: number;
	payoutProgressExchangeRateText?: string;
	totalProgramCostsProgramCurrency: number;
	availableCreditsChf: number;
	availableCreditsProgramCurrency: number;
	availableCreditsInIntervals: number;
	totalExpectedIntervals: number;
	completedSurveysCount: number;
	totalSurveysCount: number;
	surveyCompletionPercent: number;
	futureRecipientsCount: number;
	activeRecipientsCount: number;
	suspendedRecipientsCount: number;
	interruptedRecipientsCount: number;
	completedRecipientsCount: number;
	programDurationInMonths: number;
	recipientsCount: number;
};

export type ProgramDashboardSource = {
	coveredByReserves: boolean;
	programDurationInMonths: number;
	payoutPerInterval: unknown;
	payoutInterval: PayoutInterval;
	country: { currency: Currency };
	recipients: {
		id: string;
		startDate: Date | null;
		suspendedAt: Date | null;
		interruptedAt: Date | null;
		payouts: {
			paymentAt: Date;
			amount: unknown;
			amountChf: unknown;
			status: PayoutStatus;
		}[];
		surveys: { id: string; status: SurveyStatus }[];
	}[];
	campaigns: {
		contributions: {
			amountChf: unknown;
			contributorId: string;
			paymentEvent: { type: PaymentEventType; metadata: unknown } | null;
		}[];
	}[];
};

export type ProgramRecipientPoolSetup = {
	programId: string;
	countryCode: CountryCode;
	programDurationInMonths: number;
	payoutPerInterval: number;
	payoutCurrency: Currency;
	payoutInterval: PayoutInterval;
	focusOptions: { id: string; name: string }[];
	localPartnerOptions: { id: string; name: string }[];
	totalCount: number;
};

export type ProgramRecipientPoolPreview = {
	totalCount: number;
	matchingCount: number;
	budget: ProgramBudgetCalculation | null;
};

export type ProgramBudgetCalculation = {
	calculatedTotalBudget: number;
	displayMonthlyCost: number;
	exchangeRateText?: string;
	payoutToDisplayRate?: number;
	totalBudgetTooltipText: string;
	payoutPerIntervalMin: number;
	payoutPerIntervalMax: number;
};

export type PublicSubmissionProgramOption = {
	id: string;
	name: string;
	slug: string;
	countryId: string;
	countryIsoCode: CountryCode;
	recipientsCount: number;
	description: string | null;
	imageUrl: string | null;
	tags: string[];
};

export const PROGRAM_CACHE_TAG = 'programs';
