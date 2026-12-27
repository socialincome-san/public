import { Currency, PayoutInterval, PayoutStatus } from '@/generated/prisma/enums';
import { resultOk } from '@/lib/result';

const mockGetLatestRates = jest.fn();
const mockFindProgramDashboardSource = jest.fn();
const mockFindProgramFinanceSummarySource = jest.fn();
const mockGetAccessiblePrograms = jest.fn();
const mockGetExpectedIntervals = jest.fn();
const mockCountPaidOrConfirmedPayouts = jest.fn();
const mockGetRecipientLifecycleStatus = jest.fn();

jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRates: mockGetLatestRates,
}));
jest.mock('@/modules/recipients/recipient.service', () => ({
	recipientStatusService: {
		countPaidOrConfirmedPayouts: mockCountPaidOrConfirmedPayouts,
		getExpectedIntervals: mockGetExpectedIntervals,
		getRecipientLifecycleStatusFromExpectedIntervals: mockGetRecipientLifecycleStatus,
		isRecipientEligibleForPayout: jest.fn(),
	},
}));
jest.mock('./program.repository.read', () => ({
	findProgramDashboardSource: mockFindProgramDashboardSource,
	findProgramFinanceSummarySource: mockFindProgramFinanceSummarySource,
}));
jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

import { calculateProgramBudget, getProgramFinanceSummary, isReadyForFirstPayoutInterval } from './program-stats.service';

describe('program stats service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetLatestRates.mockResolvedValue(
			resultOk({
				[Currency.CHF]: 1,
				[Currency.SLE]: 20,
			}),
		);
	});

	it('calculates a monthly budget in the display currency', async () => {
		const result = await calculateProgramBudget({
			amountOfRecipients: 10,
			programDuration: 12,
			defaultPayoutPerInterval: 100,
			payoutPerInterval: 100,
			payoutInterval: PayoutInterval.monthly,
			payoutCurrency: Currency.SLE,
			displayCurrency: Currency.CHF,
		});

		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.calculatedTotalBudget).toBe(600);
			expect(result.data.displayMonthlyCost).toBe(50);
			expect(result.data.payoutToDisplayRate).toBe(0.05);
		}
	});

	it('treats reserve-covered programs as ready', async () => {
		mockFindProgramDashboardSource.mockResolvedValue({
			coveredByReserves: true,
			programDurationInMonths: 12,
			payoutPerInterval: 100,
			payoutInterval: PayoutInterval.monthly,
			country: { currency: Currency.SLE },
			recipients: [],
			campaigns: [],
		});
		mockGetExpectedIntervals.mockReturnValue(resultOk(12));

		await expect(isReadyForFirstPayoutInterval('program-1')).resolves.toEqual(resultOk(true));
	});

	describe('getProgramFinanceSummary', () => {
		// One recipient with CHF 200 paid out; an interval costs SLE 100, which is CHF 5
		const dashboardSource = (contributedChf: number, payoutInterval: PayoutInterval = PayoutInterval.monthly) => ({
			coveredByReserves: false,
			programDurationInMonths: 12,
			payoutPerInterval: 100,
			payoutInterval,
			country: { currency: Currency.SLE },
			recipients: [
				{
					id: 'recipient-1',
					startDate: null,
					suspendedAt: null,
					interruptedAt: null,
					surveys: [],
					payouts: [
						{ paymentAt: new Date(), amount: 2000, amountChf: 100, status: PayoutStatus.confirmed },
						{ paymentAt: new Date(), amount: 2000, amountChf: 100, status: PayoutStatus.paid },
					],
				},
			],
			campaigns: [{ contributions: [{ amountChf: contributedChf, contributorId: 'donor', paymentEvent: null }] }],
		});
		const summarySource = (coveredByReserves: boolean) => ({ coveredByReserves, topUpsChf: 30, paidOutInPeriodChf: 100 });

		beforeEach(() => {
			mockGetAccessiblePrograms.mockResolvedValue(resultOk([{ programId: 'program-1' }]));
			mockGetExpectedIntervals.mockReturnValue(resultOk(12));
			mockCountPaidOrConfirmedPayouts.mockReturnValue(resultOk(2));
			mockGetRecipientLifecycleStatus.mockReturnValue(resultOk('active'));
			mockGetLatestRates.mockResolvedValue(resultOk({ [Currency.CHF]: 1, [Currency.SLE]: 20, [Currency.USD]: 1.25 }));
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(100));
			mockFindProgramFinanceSummarySource.mockResolvedValue(summarySource(false));
		});

		it('refuses a program the user has no access to', async () => {
			mockGetAccessiblePrograms.mockResolvedValue(resultOk([{ programId: 'another-program' }]));

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({ success: false });
			expect(mockFindProgramFinanceSummarySource).not.toHaveBeenCalled();
		});

		it('splits the funding into campaigns and top-ups, in USD', async () => {
			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				success: true,
				data: {
					currency: Currency.USD,
					viaCampaigns: 87.5,
					viaTopUps: 37.5,
					paidFromReserves: 0,
					totalFunding: 125,
					availableCredits: -125,
					lowCreditMonths: 0,
					paidOutSoFar: 250,
					paidOutCurrentYear: 125,
				},
			});
		});

		it('fills the gap to the costs from reserves, without a warning', async () => {
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(0.1));
			mockFindProgramFinanceSummarySource.mockResolvedValue(summarySource(true));

			const result = await getProgramFinanceSummary('user-1', 'program-1');

			expect(result).toMatchObject({ success: true, data: { availableCredits: 0, lowCreditMonths: undefined } });
			expect(result.success && result.data.totalFunding).toBeCloseTo(250);
		});

		it('never shows more top-ups than funding when a payment arrives between the two reads', async () => {
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(10));

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { viaCampaigns: 0, viaTopUps: 12.5, totalFunding: 12.5 },
			});
		});

		it('fails when the program currency has no exchange rate, as costs would mix currencies', async () => {
			mockGetLatestRates.mockResolvedValue(resultOk({ [Currency.CHF]: 1, [Currency.USD]: 1.25 }));

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({ success: false });
		});

		it('warns in months, whatever the payout interval', async () => {
			// CHF 15 of credits pay three intervals
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(215));
			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { lowCreditMonths: 3 },
			});

			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(215, PayoutInterval.quarterly));
			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { lowCreditMonths: undefined },
			});
		});

		it('warns when nothing is funded and the recipients have not started yet', async () => {
			mockGetRecipientLifecycleStatus.mockReturnValue(resultOk('future'));
			mockCountPaidOrConfirmedPayouts.mockReturnValue(resultOk(0));
			mockFindProgramDashboardSource.mockResolvedValue({
				...dashboardSource(0),
				recipients: [{ ...dashboardSource(0).recipients[0], payouts: [] }],
			});

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { lowCreditMonths: 0 },
			});
		});
	});
});
