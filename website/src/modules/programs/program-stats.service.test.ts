import { Currency, PaymentEventType, PayoutInterval, PayoutStatus } from '@/generated/prisma/enums';
import { resultOk } from '@/lib/result';
import { now } from '@/lib/utils/now';

const mockGetLatestRates = jest.fn();
const mockFindProgramDashboardSource = jest.fn();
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
		const lastYear = new Date(now().getFullYear() - 1, 5, 1);
		// One recipient with CHF 200 paid out, half of it this year; an interval costs SLE 100, which is CHF 5
		// CHF 30 of the contributions, where there are that many, were paid by card in the portal
		const dashboardSource = (
			contributedChf: number,
			payoutInterval: PayoutInterval = PayoutInterval.monthly,
			coveredByReserves = false,
		) => ({
			coveredByReserves,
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
						{ paymentAt: lastYear, amount: 2000, amountChf: 100, status: PayoutStatus.confirmed },
						{ paymentAt: now(), amount: 2000, amountChf: 100, status: PayoutStatus.paid },
					],
				},
			],
			campaigns: [
				{
					contributions: [
						{ amountChf: contributedChf - Math.min(30, contributedChf), contributorId: 'donor', paymentEvent: null },
						{
							amountChf: Math.min(30, contributedChf),
							contributorId: 'owner',
							paymentEvent: { type: PaymentEventType.stripe, metadata: { source: 'portal' } },
						},
					],
				},
			],
		});

		beforeEach(() => {
			mockGetAccessiblePrograms.mockResolvedValue(resultOk([{ programId: 'program-1' }]));
			mockGetExpectedIntervals.mockReturnValue(resultOk(12));
			mockCountPaidOrConfirmedPayouts.mockReturnValue(resultOk(2));
			mockGetRecipientLifecycleStatus.mockReturnValue(resultOk('active'));
			mockGetLatestRates.mockResolvedValue(resultOk({ [Currency.CHF]: 1, [Currency.SLE]: 20, [Currency.USD]: 1.25 }));
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(100));
		});

		it('refuses a program the user has no access to', async () => {
			mockGetAccessiblePrograms.mockResolvedValue(resultOk([{ programId: 'another-program' }]));

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({ success: false });
			expect(mockFindProgramDashboardSource).not.toHaveBeenCalled();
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
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(0.1, PayoutInterval.monthly, true));

			const result = await getProgramFinanceSummary('user-1', 'program-1');

			expect(result).toMatchObject({ success: true, data: { availableCredits: 0, lowCreditMonths: undefined } });
			expect(result.success && result.data.totalFunding).toBeCloseTo(250);
		});

		it('keeps the funding figures and leaves out the budget when the program currency has no exchange rate', async () => {
			// The stats and the summary must share one read: a second one could succeed and hide the mixed budget
			mockGetLatestRates.mockClear();
			mockGetLatestRates.mockResolvedValueOnce(resultOk({ [Currency.CHF]: 1, [Currency.USD]: 1.25 }));

			const result = await getProgramFinanceSummary('user-1', 'program-1');

			expect(result).toMatchObject({ success: true, data: { totalFunding: 125, paidOutSoFar: 250, lowCreditMonths: 0 } });
			expect(result.success && result.data.totalProgramCosts).toBeUndefined();
			expect(result.success && result.data.paidOutPercent).toBeUndefined();
			expect(mockGetLatestRates).toHaveBeenCalledTimes(1);
		});

		it('reports 0 months when the credits are positive but below one payout', async () => {
			// CHF 3 of credits, one interval costs CHF 5
			mockFindProgramDashboardSource.mockResolvedValue(dashboardSource(203));

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { availableCredits: 3.75, lowCreditMonths: 0 },
			});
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

		it('does not warn when the credits cover all remaining costs, though recipients end at different times', async () => {
			// Two and four payouts left at CHF 5 each: CHF 30 of credits pay all of them, but only three full intervals
			const source = dashboardSource(230);
			mockGetExpectedIntervals.mockReturnValue(resultOk(4));
			mockCountPaidOrConfirmedPayouts.mockImplementation((payouts: unknown[]) => resultOk(payouts.length));
			mockFindProgramDashboardSource.mockResolvedValue({
				...source,
				recipients: [source.recipients[0], { ...source.recipients[0], id: 'recipient-2', payouts: [] }],
			});

			await expect(getProgramFinanceSummary('user-1', 'program-1')).resolves.toMatchObject({
				data: { availableCredits: 37.5, lowCreditMonths: undefined },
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
