import {
	Currency,
	DonationInterval,
	ProgramPermission,
	SubscriptionPaymentMethod,
	SubscriptionStatus,
} from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import { getAdminCampaignProgramIds, getCampaignFilterOption } from '@/modules/campaigns/campaign.service';
import { getContributorContributionSummary } from '@/modules/contributions/contribution.service';
import { getContributorFilterOption } from '@/modules/contributors/contributor.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { getSubscriptionStripeDetails } from '@/modules/stripe-payments/stripe-payment.service';
import { Decimal } from '@prisma/client/runtime/client';
import * as subscriptionRepository from './subscription.repository.read';
import * as subscriptionWriteRepository from './subscription.repository.write';
import {
	cancelBankTransfer,
	getBankStandingOrderCampaignId,
	getDashboardView,
	getPaginatedTableView,
	syncStripeSubscription,
	updateBankTransferAmount,
	upsertFromBankStandingOrder,
} from './subscription.service';
import type { SubscriptionTableQuery } from './subscription.types';
import { UPCOMING_PAYMENTS_PER_SUBSCRIPTION } from './subscription.types';

jest.mock('./subscription.repository.read', () => ({
	findActiveSubscriptionsByContributorId: jest.fn(),
	findSubscriptionTableSource: jest.fn(),
	findOwnedSubscriptionPaymentMethod: jest.fn(),
	findOwnedActiveBankTransferSubscription: jest.fn(),
	findOwnedActiveBankTransferQrBill: jest.fn(),
	findOwnedBankTransferSubscription: jest.fn(),
	findBankStandingOrderByReference: jest.fn(),
	findSubscriptionIdByStripeId: jest.fn(),
}));

jest.mock('./subscription.repository.write', () => ({
	createBankStandingOrder: jest.fn(),
	updateBankStandingOrder: jest.fn(),
	updateSubscriptionAmount: jest.fn(),
	updateSubscriptionLifecycle: jest.fn(),
	createStripeSubscription: jest.fn(),
	updateStripeSubscription: jest.fn(),
}));

jest.mock('@/modules/contributions/contribution.service', () => ({
	getContributorContributionSummary: jest.fn(),
}));

jest.mock('@/modules/contributors/contributor.service', () => ({
	getContributorFilterOption: jest.fn(),
}));

jest.mock('@/modules/campaigns/campaign.service', () => ({
	getAdminCampaignProgramIds: jest.fn(),
	getCampaignFilterOption: jest.fn(),
}));

jest.mock('@/modules/stripe-payments/stripe-payment.service', () => ({
	getSubscriptionStripeDetails: jest.fn(),
}));

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: jest.fn(),
}));

jest.mock('@/lib/utils/now', () => ({
	now: jest.fn(() => new Date('2026-01-15T12:00:00.000Z')),
}));

const mockFindActiveSubscriptionsByContributorId = jest.mocked(
	subscriptionRepository.findActiveSubscriptionsByContributorId,
);
const mockFindSubscriptionTableSource = jest.mocked(subscriptionRepository.findSubscriptionTableSource);
const mockFindOwnedActiveBankTransferSubscription = jest.mocked(
	subscriptionRepository.findOwnedActiveBankTransferSubscription,
);
const mockFindOwnedBankTransferSubscription = jest.mocked(subscriptionRepository.findOwnedBankTransferSubscription);
const mockFindBankStandingOrderByReference = jest.mocked(subscriptionRepository.findBankStandingOrderByReference);
const mockCreateBankStandingOrder = jest.mocked(subscriptionWriteRepository.createBankStandingOrder);
const mockUpdateBankStandingOrder = jest.mocked(subscriptionWriteRepository.updateBankStandingOrder);
const mockUpdateSubscriptionAmount = jest.mocked(subscriptionWriteRepository.updateSubscriptionAmount);
const mockUpdateSubscriptionLifecycle = jest.mocked(subscriptionWriteRepository.updateSubscriptionLifecycle);

const website = {
	actor: { type: 'contributor' as const, id: 'contributor-1', name: 'Ada Lovelace' },
	source: 'website' as const,
};

const mockGetContributorContributionSummary = jest.mocked(getContributorContributionSummary);
const mockGetSubscriptionStripeDetails = jest.mocked(getSubscriptionStripeDetails);
const mockGetAccessiblePrograms = jest.mocked(getAccessiblePrograms);
const mockGetContributorFilterOption = jest.mocked(getContributorFilterOption);
const mockGetAdminCampaignProgramIds = jest.mocked(getAdminCampaignProgramIds);
const mockGetCampaignFilterOption = jest.mocked(getCampaignFilterOption);

const expectSuccess = <T>(result: Result<T>) => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const setupDashboard = ({
	subscriptions = [],
	stripeDetails = null as { brand?: string; last4?: string; currentPeriodEnd: Date | null } | null,
}: {
	subscriptions?: {
		id: string;
		amount: Decimal;
		currency: 'CHF' | 'EUR' | 'USD';
		createdAt: Date;
		coverTransactionCosts?: boolean;
		paymentMethod: 'stripe' | 'bank_transfer';
		stripeSubscriptionId: string | null;
		bankStandingOrderReference?: string | null;
		contributor?: { paymentReferenceId: string | null };
	}[];
	stripeDetails?: { brand?: string; last4?: string; currentPeriodEnd: Date | null } | null;
} = {}) => {
	mockFindActiveSubscriptionsByContributorId.mockResolvedValue(
		subscriptions.map((subscription) => ({
			bankStandingOrderReference: null,
			coverTransactionCosts: false,
			contributor: { paymentReferenceId: null },
			...subscription,
		})),
	);
	mockGetContributorContributionSummary.mockResolvedValue({
		success: true,
		data: { totalAmountChf: 750, count: 15, firstContributionAt: new Date('2024-11-03T00:00:00.000Z') },
	});
	mockGetSubscriptionStripeDetails.mockResolvedValue({ success: true, data: stripeDetails });
};

describe('getDashboardView', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('omits qr bill when bank transfer references are incomplete or currency is unsupported', async () => {
		setupDashboard({
			subscriptions: [
				{
					id: 'sub-bank-missing-ref',
					amount: new Decimal(50),
					currency: 'CHF',
					createdAt: new Date('2024-11-01T00:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.bank_transfer,
					stripeSubscriptionId: null,
					bankStandingOrderReference: null,
					contributor: { paymentReferenceId: '1735689600000' },
				},
			],
		});
		expect(expectSuccess(await getDashboardView('contributor-1')).activeSubscriptions[0]?.paymentDisplay).toEqual({
			type: 'bank_transfer',
			qrBill: null,
		});

		setupDashboard({
			subscriptions: [
				{
					id: 'sub-bank-usd',
					amount: new Decimal(50),
					currency: 'USD',
					createdAt: new Date('2024-11-01T00:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.bank_transfer,
					stripeSubscriptionId: null,
					bankStandingOrderReference: '1731700000',
					contributor: { paymentReferenceId: '1735689600000' },
				},
			],
		});
		expect(expectSuccess(await getDashboardView('contributor-1')).activeSubscriptions[0]?.paymentDisplay).toEqual({
			type: 'bank_transfer',
			qrBill: null,
		});
	});

	it('returns null monthly total for mixed currencies', async () => {
		setupDashboard({
			subscriptions: [
				{
					id: 'sub-1',
					amount: new Decimal(20),
					currency: 'CHF',
					createdAt: new Date('2024-11-01T00:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.bank_transfer,
					stripeSubscriptionId: null,
				},
				{
					id: 'sub-2',
					amount: new Decimal(30),
					currency: 'EUR',
					createdAt: new Date('2025-01-15T00:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.stripe,
					stripeSubscriptionId: 'sub_123',
				},
			],
		});

		expect(expectSuccess(await getDashboardView('contributor-1')).monthlyContribution).toEqual({
			totalAmount: null,
			currency: null,
			activeCount: 2,
		});
	});

	it('schedules stripe upcoming payments from currentPeriodEnd', async () => {
		setupDashboard({
			subscriptions: [
				{
					id: 'sub-stripe',
					amount: new Decimal(30),
					currency: 'CHF',
					createdAt: new Date('2024-09-01T10:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.stripe,
					stripeSubscriptionId: 'sub_123',
				},
			],
			stripeDetails: { brand: 'Visa', last4: '4242', currentPeriodEnd: new Date('2026-03-05T00:00:00.000Z') },
		});

		const data = expectSuccess(await getDashboardView('contributor-1'));

		expect(data.upcomingPayments).toHaveLength(UPCOMING_PAYMENTS_PER_SUBSCRIPTION);
		expect(data.upcomingPayments.map((payment) => payment.scheduledAt.toISOString())).toEqual([
			'2026-03-05T00:00:00.000Z',
			'2026-04-05T00:00:00.000Z',
			'2026-05-05T00:00:00.000Z',
			'2026-06-05T00:00:00.000Z',
		]);
	});

	it('skips stripe upcoming payments when details or currentPeriodEnd are missing', async () => {
		const consoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		setupDashboard({
			subscriptions: [
				{
					id: 'sub-stripe',
					amount: new Decimal(30),
					currency: 'CHF',
					createdAt: new Date('2024-09-01T10:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.stripe,
					stripeSubscriptionId: 'sub_123',
				},
			],
			stripeDetails: null,
		});

		expect(expectSuccess(await getDashboardView('contributor-1')).upcomingPayments).toEqual([]);
		expect(consoleWarn).toHaveBeenCalledWith('Skipping upcoming payments for Stripe subscription', {
			subscriptionId: 'sub-stripe',
			stripeSubscriptionId: 'sub_123',
			reason: 'stripe_details_unavailable',
		});

		setupDashboard({
			subscriptions: [
				{
					id: 'sub-stripe',
					amount: new Decimal(30),
					currency: 'CHF',
					createdAt: new Date('2024-09-01T10:00:00.000Z'),
					paymentMethod: SubscriptionPaymentMethod.stripe,
					stripeSubscriptionId: 'sub_123',
				},
			],
			stripeDetails: { brand: 'Visa', last4: '4242', currentPeriodEnd: null },
		});

		expect(expectSuccess(await getDashboardView('contributor-1')).upcomingPayments).toEqual([]);
		expect(consoleWarn).toHaveBeenCalledWith('Skipping upcoming payments for Stripe subscription', {
			subscriptionId: 'sub-stripe',
			stripeSubscriptionId: 'sub_123',
			reason: 'current_period_end_missing',
		});
		consoleWarn.mockRestore();
	});
});

const defaultTableQuery: SubscriptionTableQuery = { page: 1, pageSize: 10, search: '' };

const setupPortal = ({
	accessiblePrograms = [{ programId: 'program-1', programName: 'Core', permission: ProgramPermission.operator }],
	accessError,
	subscriptions = [],
	totalCount,
}: {
	accessiblePrograms?: { programId: string; programName: string; permission: ProgramPermission }[];
	accessError?: string;
	subscriptions?: {
		id: string;
		createdAt: Date;
		amount: Decimal;
		currency: 'CHF' | 'EUR' | 'USD';
		status: 'active' | 'ended';
		cancellationReason: 'financial_situation_changed' | 'prefer_one_time' | null;
		paymentMethod: 'stripe' | 'bank_transfer';
		stripeSubscriptionId: string | null;
		bankStandingOrderReference: string | null;
		contributor: { contact: { firstName: string; lastName: string; email: string } };
	}[];
	totalCount?: number;
} = {}) => {
	mockFindSubscriptionTableSource.mockResolvedValue({
		subscriptions,
		totalCount: totalCount ?? subscriptions.length,
	});
	mockGetAccessiblePrograms.mockResolvedValue(
		accessError ? { success: false, error: accessError } : { success: true, data: accessiblePrograms },
	);
};

const stripeTableSubscription = {
	id: 'sub-stripe',
	createdAt: new Date('2024-09-01T10:00:00.000Z'),
	amount: new Decimal(1200),
	currency: 'CHF' as const,
	status: 'active' as const,
	cancellationReason: null,
	paymentMethod: 'stripe' as const,
	stripeSubscriptionId: 'sub_core_high_monthly',
	bankStandingOrderReference: null,
	contributor: { contact: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' } },
};

describe('getPaginatedTableView', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAdminCampaignProgramIds.mockResolvedValue({ success: true, data: [] });
	});

	it('returns empty rows when the user has no operator program access', async () => {
		setupPortal({
			accessiblePrograms: [{ programId: 'program-owner', programName: 'Owner only', permission: ProgramPermission.owner }],
		});

		expect(expectSuccess(await getPaginatedTableView('user-1', defaultTableQuery))).toEqual({
			tableRows: [],
			totalCount: 0,
			contributorFilterOptions: [],
			campaignFilterOptions: [],
		});
		expect(mockFindSubscriptionTableSource).not.toHaveBeenCalled();
	});

	it('propagates program access failures', async () => {
		setupPortal({ accessError: 'User has no active organization' });
		const result = await getPaginatedTableView('user-1', defaultTableQuery);

		expect(result.success).toBe(false);
		if (result.success) {
			throw new Error('Expected failure');
		}
		expect(result.error).toBe('User has no active organization');
	});

	it('scopes subscriptions to operator programs only', async () => {
		setupPortal({
			accessiblePrograms: [
				{ programId: 'program-1', programName: 'Core', permission: ProgramPermission.operator },
				{ programId: 'program-owner', programName: 'Owner only', permission: ProgramPermission.owner },
			],
			subscriptions: [stripeTableSubscription],
		});

		await getPaginatedTableView('user-1', defaultTableQuery);

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith({
			accessibleProgramIds: ['program-1'],
			contributorId: undefined,
			campaignId: undefined,
			query: defaultTableQuery,
		});
	});

	it('filters by an accessible contributor and offers it as filter option', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetContributorFilterOption.mockResolvedValue({
			success: true,
			data: { id: 'contributor-1', name: 'Ada Lovelace' },
		});

		const data = expectSuccess(
			await getPaginatedTableView('user-1', { ...defaultTableQuery, contributorId: 'contributor-1' }),
		);

		expect(mockGetContributorFilterOption).toHaveBeenCalledWith('contributor-1', ['program-1']);
		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(
			expect.objectContaining({ contributorId: 'contributor-1' }),
		);
		expect(data.contributorFilterOptions).toEqual([{ id: 'contributor-1', name: 'Ada Lovelace' }]);
	});

	it('filters by an accessible campaign and offers it as filter option', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetCampaignFilterOption.mockResolvedValue({ success: true, data: { id: 'campaign-1', name: 'core-campaign' } });

		const data = expectSuccess(await getPaginatedTableView('user-1', { ...defaultTableQuery, campaignId: 'campaign-1' }));

		expect(mockGetCampaignFilterOption).toHaveBeenCalledWith('campaign-1', ['program-1']);
		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(expect.objectContaining({ campaignId: 'campaign-1' }));
		expect(data.campaignFilterOptions).toEqual([{ id: 'campaign-1', name: 'core-campaign' }]);
	});

	it('lets admins read a campaign outside the operated programs', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetAdminCampaignProgramIds.mockResolvedValue({ success: true, data: ['program-2'] });
		mockGetCampaignFilterOption.mockResolvedValue({ success: true, data: { id: 'campaign-2', name: 'other-campaign' } });

		expectSuccess(await getPaginatedTableView('user-1', { ...defaultTableQuery, campaignId: 'campaign-2' }));

		expect(mockGetCampaignFilterOption).toHaveBeenCalledWith('campaign-2', ['program-1', 'program-2']);
		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(
			expect.objectContaining({ accessibleProgramIds: ['program-1', 'program-2'], campaignId: 'campaign-2' }),
		);
	});

	it('lets admins without an active organization read a campaign', async () => {
		setupPortal({ accessError: 'User has no active organization' });
		mockGetAdminCampaignProgramIds.mockResolvedValue({ success: true, data: ['program-2'] });
		mockGetCampaignFilterOption.mockResolvedValue({ success: true, data: { id: 'campaign-2', name: 'other-campaign' } });
		mockFindSubscriptionTableSource.mockResolvedValue({ subscriptions: [], totalCount: 0 });

		expectSuccess(await getPaginatedTableView('user-1', { ...defaultTableQuery, campaignId: 'campaign-2' }));

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(
			expect.objectContaining({ accessibleProgramIds: ['program-2'], campaignId: 'campaign-2' }),
		);
	});

	it('fails instead of listing other campaigns when the admin access cannot be checked', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetAdminCampaignProgramIds.mockResolvedValue({ success: false, error: 'Could not get user role' });

		const result = await getPaginatedTableView('user-1', { ...defaultTableQuery, campaignId: 'campaign-2' });

		expect(result.success).toBe(false);
		expect(mockFindSubscriptionTableSource).not.toHaveBeenCalled();
	});

	it('keeps the contributor filter of an admin without naming the contributor', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetAdminCampaignProgramIds.mockResolvedValue({ success: true, data: ['program-2'] });
		mockGetCampaignFilterOption.mockResolvedValue({ success: true, data: { id: 'campaign-2', name: 'other-campaign' } });
		mockGetContributorFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(
			await getPaginatedTableView('user-1', {
				...defaultTableQuery,
				campaignId: 'campaign-2',
				contributorId: 'contributor-other',
			}),
		);

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(
			expect.objectContaining({ campaignId: 'campaign-2', contributorId: 'contributor-other' }),
		);
		expect(data.contributorFilterOptions).toEqual([{ id: 'contributor-other', name: 'Selected contributor' }]);
	});

	it('lists nothing for an unknown or inaccessible campaign and keeps the filter clearable', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetCampaignFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(
			await getPaginatedTableView('user-1', { ...defaultTableQuery, campaignId: 'campaign-other' }),
		);

		expect(data).toMatchObject({
			tableRows: [],
			totalCount: 0,
			campaignFilterOptions: [{ id: 'campaign-other', name: 'Unavailable campaign' }],
		});
		expect(mockFindSubscriptionTableSource).not.toHaveBeenCalled();
	});

	it('ignores a contributor outside the operated programs', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });
		mockGetContributorFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(
			await getPaginatedTableView('user-1', { ...defaultTableQuery, contributorId: 'contributor-other' }),
		);

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith(expect.objectContaining({ contributorId: undefined }));
		expect(data.contributorFilterOptions).toEqual([]);
	});

	it('applies status, payment method, and search filters', async () => {
		setupPortal({ subscriptions: [stripeTableSubscription] });

		await getPaginatedTableView('user-1', {
			...defaultTableQuery,
			subscriptionStatus: 'ended',
			subscriptionPaymentMethod: 'bank_transfer',
			search: 'ada@example.com',
		});

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith({
			accessibleProgramIds: ['program-1'],
			contributorId: undefined,
			campaignId: undefined,
			query: {
				...defaultTableQuery,
				subscriptionStatus: 'ended',
				subscriptionPaymentMethod: 'bank_transfer',
				search: 'ada@example.com',
			},
		});
	});

	it('maps table rows and paginates', async () => {
		const bankSubscription = {
			id: 'sub-bank',
			createdAt: new Date('2024-10-15T10:00:00.000Z'),
			amount: new Decimal(80),
			currency: 'CHF' as const,
			status: 'ended' as const,
			cancellationReason: 'prefer_one_time' as const,
			paymentMethod: 'bank_transfer' as const,
			stripeSubscriptionId: null,
			bankStandingOrderReference: '1731700000',
			contributor: { contact: { firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com' } },
		};
		setupPortal({
			subscriptions: [bankSubscription],
			totalCount: 21,
		});

		const data = expectSuccess(
			await getPaginatedTableView('user-1', {
				page: 3,
				pageSize: 10,
				search: '',
				sortBy: 'amount',
				sortDirection: 'asc',
			}),
		);

		expect(mockFindSubscriptionTableSource).toHaveBeenCalledWith({
			accessibleProgramIds: ['program-1'],
			contributorId: undefined,
			campaignId: undefined,
			query: {
				page: 3,
				pageSize: 10,
				search: '',
				sortBy: 'amount',
				sortDirection: 'asc',
			},
		});
		expect(data.totalCount).toBe(21);
		expect(data.tableRows).toEqual([
			{
				id: 'sub-bank',
				firstName: 'Grace',
				lastName: 'Hopper',
				email: 'grace@example.com',
				amount: 80,
				currency: 'CHF',
				status: 'ended',
				cancellationReason: 'prefer_one_time',
				paymentMethod: 'bank_transfer',
				stripeSubscriptionId: null,
				bankStandingOrderReference: '1731700000',
				createdAt: bankSubscription.createdAt,
			},
		]);
	});
});

describe('bank transfer mutations', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('rejects invalid amounts and missing or ended subscriptions', async () => {
		const invalidAmount = await updateBankTransferAmount(website, {
			contributorId: 'contributor-1',
			subscriptionId: 'sub-bank',
			amount: 0,
		});
		expect(invalidAmount.success).toBe(false);
		expect(mockFindOwnedActiveBankTransferSubscription).not.toHaveBeenCalled();

		mockFindOwnedActiveBankTransferSubscription.mockResolvedValueOnce(null);
		const missing = await updateBankTransferAmount(website, {
			contributorId: 'contributor-1',
			subscriptionId: 'sub-bank',
			amount: 50,
		});
		expect(missing).toEqual({ success: false, error: 'Subscription not found' });
		expect(mockUpdateSubscriptionAmount).not.toHaveBeenCalled();

		mockFindOwnedBankTransferSubscription.mockResolvedValueOnce({ id: 'sub-bank', status: SubscriptionStatus.ended });
		const ended = await cancelBankTransfer(website, {
			contributorId: 'contributor-1',
			subscriptionId: 'sub-bank',
			reason: 'other',
		});
		expect(ended).toEqual({ success: false, error: 'Subscription not found' });
		expect(mockUpdateSubscriptionLifecycle).not.toHaveBeenCalled();
	});

	it('attributes amount changes and cancellations to the caller', async () => {
		mockFindOwnedActiveBankTransferSubscription.mockResolvedValueOnce({ id: 'sub-bank', currency: Currency.CHF });
		await updateBankTransferAmount(website, { contributorId: 'contributor-1', subscriptionId: 'sub-bank', amount: 50 });
		mockFindOwnedBankTransferSubscription.mockResolvedValueOnce({ id: 'sub-bank', status: SubscriptionStatus.active });
		await cancelBankTransfer(website, { contributorId: 'contributor-1', subscriptionId: 'sub-bank', reason: 'other' });

		expect(mockUpdateSubscriptionAmount).toHaveBeenCalledWith(website, 'sub-bank', 50);
		expect(mockUpdateSubscriptionLifecycle).toHaveBeenCalledWith(
			website,
			expect.objectContaining({ subscriptionId: 'sub-bank', status: SubscriptionStatus.ended, cancellationReason: 'other' }),
		);
	});
});

describe('upsertFromBankStandingOrder', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	const standingOrderInput = {
		bankStandingOrderReference: '1731700000',
		contributorId: 'contributor-b',
		campaignId: 'campaign-1',
		amount: 50,
		currency: Currency.CHF,
	};

	it('refuses to reassign a standing-order reference owned by another contributor', async () => {
		mockFindBankStandingOrderByReference.mockResolvedValue({
			id: 'sub-a',
			contributorId: 'contributor-a',
			campaignId: 'campaign-id',
		});

		const result = await upsertFromBankStandingOrder(website, standingOrderInput);

		expect(result).toEqual({ success: false, error: 'Standing order reference is already in use' });
		expect(mockUpdateBankStandingOrder).not.toHaveBeenCalled();
	});

	it('allows the same contributor to refresh their monthly standing order', async () => {
		mockFindBankStandingOrderByReference.mockResolvedValue({
			id: 'sub-b',
			contributorId: 'contributor-b',
			campaignId: 'campaign-id',
		});
		const updated = {
			id: 'sub-b',
			status: SubscriptionStatus.active,
			campaignId: 'campaign-1',
			stripeSubscriptionId: null,
			bankStandingOrderReference: '1731700000',
		};
		mockUpdateBankStandingOrder.mockResolvedValue(updated);

		const result = await upsertFromBankStandingOrder(website, standingOrderInput);

		expect(result).toEqual({ success: true, data: updated });
		expect(mockUpdateBankStandingOrder).toHaveBeenCalledWith(website, 'sub-b', standingOrderInput);
	});

	it('creates a standing order when the reference is unused', async () => {
		mockFindBankStandingOrderByReference.mockResolvedValue(null);
		const created = {
			id: 'sub-new',
			status: SubscriptionStatus.active,
			campaignId: 'campaign-1',
			stripeSubscriptionId: null,
			bankStandingOrderReference: '1731700000',
		};
		mockCreateBankStandingOrder.mockResolvedValue(created);

		const result = await upsertFromBankStandingOrder(website, standingOrderInput);

		expect(result).toEqual({ success: true, data: created });
		expect(mockCreateBankStandingOrder).toHaveBeenCalledWith(website, standingOrderInput);
	});
});

describe('syncStripeSubscription', () => {
	const webhook = { actor: { type: 'system' as const, id: 'stripe-webhook' }, source: 'system' as const };
	const input = {
		stripeSubscriptionId: 'sub_stripe_1',
		contributorId: 'contributor-1',
		campaignId: 'campaign-1',
		amount: 50,
		currency: Currency.CHF,
		interval: DonationInterval.monthly,
		status: SubscriptionStatus.active,
		canceledAt: null,
		coverTransactionCosts: false,
	};

	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('creates unknown and updates known Stripe subscriptions', async () => {
		jest.mocked(subscriptionRepository.findSubscriptionIdByStripeId).mockResolvedValueOnce(null);
		jest.mocked(subscriptionWriteRepository.createStripeSubscription).mockResolvedValueOnce({ id: 'sub-new' });
		await expect(syncStripeSubscription(webhook, input)).resolves.toMatchObject({ data: { id: 'sub-new' } });

		jest.mocked(subscriptionRepository.findSubscriptionIdByStripeId).mockResolvedValueOnce({ id: 'sub-1' });
		jest.mocked(subscriptionWriteRepository.updateStripeSubscription).mockResolvedValueOnce({ id: 'sub-1' });
		await expect(syncStripeSubscription(webhook, input)).resolves.toMatchObject({ data: { id: 'sub-1' } });

		expect(subscriptionWriteRepository.createStripeSubscription).toHaveBeenCalledWith(webhook, input);
		expect(subscriptionWriteRepository.updateStripeSubscription).toHaveBeenCalledWith(webhook, 'sub-1', input);
	});
});

describe('getBankStandingOrderCampaignId', () => {
	it('returns the campaign of the standing order of the paying contributor only', async () => {
		mockFindBankStandingOrderByReference.mockResolvedValue({
			id: 'sub-1',
			contributorId: 'contributor-1',
			campaignId: 'campaign-1',
		});

		expect(await getBankStandingOrderCampaignId('1731700000', 'contributor-1')).toEqual({
			success: true,
			data: 'campaign-1',
		});
		expect(await getBankStandingOrderCampaignId('1731700000', 'contributor-2')).toEqual({ success: true, data: undefined });
	});
});
