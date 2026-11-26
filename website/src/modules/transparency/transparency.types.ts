import type { ContributionSourceType, CountryCode } from '@/generated/prisma/enums';
import type { BankAccountLatestReserve } from '@/modules/reserves/reserve.types';

export type TransparencyFinancialPeriod = { kind: 'all-time' } | { kind: 'ytd' } | { kind: 'year'; year: number };

export type CountryContributionRow = {
	countryCode: CountryCode;
	totalChf: number;
	contributorCount: number;
};

export type TransparencyCountrySegmentCode = CountryCode | 'OTHER';

export type TransparencyCountrySegment = {
	countryCode: TransparencyCountrySegmentCode;
	totalChf: number;
	percentageOfTotal: number;
	unitCount: number;
	color: string;
};

export type TransparencyCountriesData = {
	totalContributionsChf: number;
	countriesCount: number;
	segments: TransparencyCountrySegment[];
	otherCountries: {
		countryCode: CountryCode;
		totalChf: number;
	}[];
};

export type TransparencySummaryData = {
	financialSummary: {
		inflowsChf: number;
		inflowsBySourceChf: Record<ContributionSourceType, number>;
		outflowsChf: number;
		reservesChf: number;
	};
	reserveAccounts: BankAccountLatestReserve[];
};

// The countries the selection funnel zooms into
export const SELECTION_FUNNEL_COUNTRIES: CountryCode[] = ['SL', 'LR', 'GH'];

// Each number is null when it could not be loaded
export type SelectionFunnelStats = {
	// Local partners nominate communities, so each one counts as a community
	communityCount: number | null;
	poolCount: number | null;
	recipientCount: number | null;
	programCount: number | null;
};
