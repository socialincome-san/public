import { ContributionSourceType } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UnassignedCandidateFilter } from '@/modules/candidates/candidate.types';
import type {
	ContributionCountryRow,
	ContributionDateRange,
	ContributionSourceTotals,
} from '@/modules/contributions/contribution.types';
import type { PublicCountryStatsMap } from '@/modules/countries/country.types';
import type { PayoutDateRange } from '@/modules/payouts/payout.types';
import type { LatestReserves } from '@/modules/reserves/reserve.types';
import { format, startOfMonth, subMonths } from 'date-fns';

const mockGetSucceededContributionTotal = jest.fn<Promise<Result<number>>, [dateRange?: ContributionDateRange]>();
const mockGetSucceededContributionSourceTotals = jest.fn<Promise<Result<ContributionSourceTotals>>, []>();
const mockGetSucceededContributionsByContributorCountry = jest.fn<
	Promise<Result<ContributionCountryRow[]>>,
	[dateRange?: ContributionDateRange]
>();
const mockGetPaidOrConfirmedPayoutTotal = jest.fn<Promise<Result<number>>, [dateRange?: PayoutDateRange]>();
const mockGetLatestReserves = jest.fn<Promise<Result<LatestReserves>>, []>();

jest.mock('@/modules/contributions/contribution.service', () => ({
	getSucceededContributionTotal: mockGetSucceededContributionTotal,
	getSucceededContributionSourceTotals: mockGetSucceededContributionSourceTotals,
	getSucceededContributionsByContributorCountry: mockGetSucceededContributionsByContributorCountry,
}));

jest.mock('@/modules/payouts/payout.service', () => ({
	getPaidOrConfirmedPayoutTotal: mockGetPaidOrConfirmedPayoutTotal,
}));

jest.mock('@/modules/reserves/reserve.service', () => ({
	getLatestReserves: mockGetLatestReserves,
}));

const mockGetLocalPartners = jest.fn<Promise<Result<unknown[]>>, [language: string]>();
const mockCountUnassignedCandidates = jest.fn<Promise<Result<{ count: number }>>, [filter: UnassignedCandidateFilter]>();
const mockGetPublicCountryStatsByIsoCodes = jest.fn<Promise<Result<PublicCountryStatsMap>>, [isoCodes: string[]]>();

jest.mock('@/modules/storyblok-content/storyblok-content.service', () => ({
	getLocalPartners: mockGetLocalPartners,
}));

jest.mock('@/modules/candidates/candidate.service', () => ({
	countUnassignedCandidates: mockCountUnassignedCandidates,
}));

jest.mock('@/modules/countries/country.service', () => ({
	getPublicCountryStatsByIsoCodes: mockGetPublicCountryStatsByIsoCodes,
}));

import {
	getContributionsByCountryData,
	getRunwayMonths,
	getSelectionFunnelStats,
	getTotalContributionsChf,
	getTransparencySummary,
} from './transparency.service';

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const countryRow = (
	countryCode: ContributionCountryRow['countryCode'],
	totalChf: number,
	contributorCount = 1,
): ContributionCountryRow => ({ countryCode, totalChf, contributorCount });

beforeEach(() => {
	jest.clearAllMocks();
	mockGetSucceededContributionTotal.mockResolvedValue({ success: true, data: 0 });
	mockGetSucceededContributionSourceTotals.mockResolvedValue({
		success: true,
		data: {
			[ContributionSourceType.individual]: 0,
			[ContributionSourceType.foundation_grant]: 0,
			[ContributionSourceType.corporate_partner]: 0,
		},
	});
	mockGetSucceededContributionsByContributorCountry.mockResolvedValue({ success: true, data: [] });
	mockGetPaidOrConfirmedPayoutTotal.mockResolvedValue({ success: true, data: 0 });
	mockGetLatestReserves.mockResolvedValue({ success: true, data: { accounts: [], total: 0 } });
});

describe('getTotalContributionsChf', () => {
	test('requests all-time contributions without a date filter', async () => {
		mockGetSucceededContributionTotal.mockResolvedValue({ success: true, data: 125 });

		expect(await getTotalContributionsChf()).toEqual({ success: true, data: 125 });
		expect(mockGetSucceededContributionTotal).toHaveBeenCalledWith(undefined);
	});

	test('maps a selected year to complete year bounds', async () => {
		await getTotalContributionsChf({ kind: 'year', year: 2025 });

		expect(mockGetSucceededContributionTotal).toHaveBeenCalledWith({
			gte: new Date('2025-01-01T00:00:00.000Z'),
			lt: new Date('2026-01-01T00:00:00.000Z'),
		});
	});

	test('returns a stable failure when the dependency throws', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGetSucceededContributionTotal.mockRejectedValue(new Error('Database unavailable'));

		expect(await getTotalContributionsChf()).toEqual({
			success: false,
			error: 'Could not fetch total contributions',
		});
		consoleError.mockRestore();
	});
});

describe('getTransparencySummary', () => {
	test('returns inflows, outflows, and reserve data', async () => {
		const accounts = [
			{
				bankAccountId: 'account-1',
				bankAccountNumber: 'CH00',
				description: 'Operating',
				amountChf: 45,
				recordedAt: new Date('2026-08-15T12:00:00.000Z'),
			},
		];
		mockGetSucceededContributionTotal.mockResolvedValue({ success: true, data: 125 });
		mockGetSucceededContributionSourceTotals.mockResolvedValue({
			success: true,
			data: {
				[ContributionSourceType.individual]: 60,
				[ContributionSourceType.foundation_grant]: 40,
				[ContributionSourceType.corporate_partner]: 25,
			},
		});
		mockGetPaidOrConfirmedPayoutTotal.mockResolvedValue({ success: true, data: 80 });
		mockGetLatestReserves.mockResolvedValue({ success: true, data: { accounts, total: 45 } });

		expect(await getTransparencySummary()).toEqual({
			success: true,
			data: {
				financialSummary: {
					inflowsChf: 125,
					inflowsBySourceChf: {
						[ContributionSourceType.individual]: 60,
						[ContributionSourceType.foundation_grant]: 40,
						[ContributionSourceType.corporate_partner]: 25,
					},
					outflowsChf: 80,
					reservesChf: 45,
				},
				reserveAccounts: accounts,
			},
		});
	});

	test('propagates reserve lookup failures', async () => {
		mockGetLatestReserves.mockResolvedValue({ success: false, error: 'Reserve lookup failed' });

		expect(await getTransparencySummary()).toEqual({ success: false, error: 'Reserve lookup failed' });
	});
});

describe('getContributionsByCountryData', () => {
	test('sorts countries, groups overflow, and allocates exactly 100 units', async () => {
		mockGetSucceededContributionsByContributorCountry.mockResolvedValue({
			success: true,
			data: [countryRow('IT', 1), countryRow('CH', 80), countryRow('US', 5), countryRow('DE', 10), countryRow('FR', 4)],
		});

		const data = expectSuccess(await getContributionsByCountryData(2));

		expect(data.totalContributionsChf).toBe(100);
		expect(data.countriesCount).toBe(5);
		expect(data.segments.map(({ countryCode }) => countryCode)).toEqual(['CH', 'DE', 'OTHER']);
		expect(data.segments.reduce((sum, segment) => sum + segment.unitCount, 0)).toBe(100);
		expect(data.otherCountries.map(({ countryCode }) => countryCode)).toEqual(['US', 'FR', 'IT']);
	});

	test('keeps every positive segment visible when units are available', async () => {
		mockGetSucceededContributionsByContributorCountry.mockResolvedValue({
			success: true,
			data: [countryRow('CH', 1_000_000), countryRow('DE', 1), countryRow('FR', 1)],
		});

		const data = expectSuccess(await getContributionsByCountryData());

		expect(data.segments.map(({ unitCount }) => unitCount)).toEqual([98, 1, 1]);
	});

	test('returns an empty model for missing contribution data', async () => {
		expect(await getContributionsByCountryData()).toEqual({
			success: true,
			data: {
				totalContributionsChf: 0,
				countriesCount: 0,
				segments: [],
				otherCountries: [],
			},
		});
	});
});

describe('reserves and runway', () => {
	test('uses the month before the latest reserve recording and floors full months', async () => {
		mockGetLatestReserves.mockResolvedValue({
			success: true,
			data: {
				accounts: [
					{
						bankAccountId: 'account-1',
						bankAccountNumber: null,
						description: null,
						amountChf: 173_780,
						recordedAt: new Date('2026-08-15T12:00:00.000Z'),
					},
				],
				total: 173_780,
			},
		});
		mockGetPaidOrConfirmedPayoutTotal.mockResolvedValue({ success: true, data: 9_905 });

		expect(await getRunwayMonths()).toEqual({ success: true, data: 17 });
		const dateRange = mockGetPaidOrConfirmedPayoutTotal.mock.calls[0]?.[0];
		expect(dateRange?.gte && format(dateRange.gte, 'yyyy-MM')).toBe('2026-07');
		expect(dateRange?.lt && format(dateRange.lt, 'yyyy-MM')).toBe('2026-08');
	});

	test('fails when the last completed month has no recipient payments', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		const referenceDate = new Date('2026-10-12T00:00:00.000Z');
		mockGetLatestReserves.mockResolvedValue({
			success: true,
			data: {
				accounts: [
					{
						bankAccountId: 'account-1',
						bankAccountNumber: null,
						description: null,
						amountChf: 0,
						recordedAt: referenceDate,
					},
				],
				total: 0,
			},
		});

		expect(await getRunwayMonths()).toEqual({
			success: false,
			error: 'No recipient payments in the last completed month',
		});
		expect(consoleError).toHaveBeenCalledWith(
			'Could not calculate runway months: no recipient payments in the last completed month',
			{
				referenceDate,
				paymentPeriod: {
					gte: startOfMonth(subMonths(referenceDate, 1)),
					lt: startOfMonth(referenceDate),
				},
				reservesChf: 0,
				monthlyPaymentsChf: 0,
			},
		);
		consoleError.mockRestore();
	});
});

describe('getSelectionFunnelStats', () => {
	const poolByCountry = (counts: Partial<Record<string, number>>) =>
		mockCountUnassignedCandidates.mockImplementation(({ countryCode }) => {
			const count = countryCode ? counts[countryCode] : undefined;

			return Promise.resolve(
				count === undefined ? { success: false, error: 'Could not count candidates' } : { success: true, data: { count } },
			);
		});

	it.each(['en', 'de', 'fr', 'it'])(
		'counts local partners in %s and sums the pool, recipients and programs',
		async (language) => {
			mockGetLocalPartners.mockResolvedValue({ success: true, data: Array.from({ length: 12 }, () => ({})) });
			poolByCountry({ SL: 800, LR: 300, GH: 200 });
			mockGetPublicCountryStatsByIsoCodes.mockResolvedValue({
				success: true,
				data: { SL: { programsCount: 3, recipientsCount: 150 }, LR: { programsCount: 1, recipientsCount: 30 } },
			});

			await expect(getSelectionFunnelStats(language)).resolves.toEqual({
				success: true,
				data: { partnerCount: 12, poolCount: 1300, recipientCount: 180, programCount: 4 },
			});
			expect(mockCountUnassignedCandidates.mock.calls.map(([filter]) => filter.countryCode)).toEqual(['SL', 'LR', 'GH']);
			expect(mockGetPublicCountryStatsByIsoCodes).toHaveBeenCalledWith(['SL', 'LR', 'GH']);
			expect(mockGetLocalPartners).toHaveBeenCalledWith(language);
		},
	);

	it('leaves out only the numbers that fail to load', async () => {
		mockGetLocalPartners.mockResolvedValue({ success: false, error: 'Could not fetch Storyblok local partners' });
		poolByCountry({ SL: 25, LR: 10, GH: 5 });
		mockGetPublicCountryStatsByIsoCodes.mockResolvedValue({ success: false, error: 'Could not load country stats map' });

		await expect(getSelectionFunnelStats('en')).resolves.toEqual({
			success: true,
			data: { partnerCount: null, poolCount: 40, recipientCount: null, programCount: null },
		});
	});

	it('leaves out the pool when one country could not be counted', async () => {
		mockGetLocalPartners.mockResolvedValue({ success: true, data: Array.from({ length: 12 }, () => ({})) });
		poolByCountry({ SL: 25, GH: 5 });
		mockGetPublicCountryStatsByIsoCodes.mockResolvedValue({ success: true, data: {} });

		await expect(getSelectionFunnelStats('en')).resolves.toEqual({
			success: true,
			data: { partnerCount: 12, poolCount: null, recipientCount: null, programCount: null },
		});
	});

	it('preserves zero totals when matching country stats rows exist', async () => {
		mockGetLocalPartners.mockResolvedValue({ success: true, data: Array.from({ length: 12 }, () => ({})) });
		poolByCountry({ SL: 25, LR: 10, GH: 5 });
		mockGetPublicCountryStatsByIsoCodes.mockResolvedValue({
			success: true,
			data: { SL: { programsCount: 0, recipientsCount: 0 } },
		});

		await expect(getSelectionFunnelStats('en')).resolves.toEqual({
			success: true,
			data: { partnerCount: 12, poolCount: 40, recipientCount: 0, programCount: 0 },
		});
	});
});
