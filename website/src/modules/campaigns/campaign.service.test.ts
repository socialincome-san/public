jest.mock('./campaign.repository.write', () => ({}));
jest.mock('./campaign.repository.read', () => ({
	findCampaignsForCmsJoin: jest.fn(),
	findCampaignsForPublicStats: jest.fn(),
	findCampaignTableEntries: jest.fn(),
	findAdminCampaignTableEntries: jest.fn(),
	findCampaignProgramId: jest.fn(),
}));
jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRateForCurrency: jest.fn(),
}));
jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: jest.fn(),
}));
jest.mock('@/modules/users/user.service', () => ({ getUserRole: jest.fn(), isAdmin: jest.fn() }));
jest.mock('@/integrations/storyblok/storyblok-campaign.integration', () => ({
	fetchStoryblokListedCampaigns: jest.fn(),
}));
jest.mock('@/integrations/storyblok/storyblok-management.integration', () => ({
	listCampaignDefaultImages: jest.fn(),
}));
jest.mock('@/lib/utils/now', () => ({
	now: () => new Date('2025-06-15T12:00:00.000Z'),
	nowMs: () => new Date('2025-06-15T12:00:00.000Z').getTime(),
}));

import { ProgramPermission, UserRole, type Currency } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getLatestRateForCurrency } from '@/modules/exchange-rates/exchange-rate.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { getUserRole, isAdmin } from '@/modules/users/user.service';
import { Decimal } from '@prisma/client/runtime/client';
import * as campaignRepository from './campaign.repository.read';
import {
	getAdminCampaignProgramIds,
	getCampaignsForCmsJoin,
	getCampaignTableEntries,
	getProgramCampaignTableEntries,
	getPublicCampaignStatsByIds,
	getPublicCampaignsWithStats,
} from './campaign.service';

const mockFindCampaignsForCmsJoin = jest.mocked(campaignRepository.findCampaignsForCmsJoin);
const mockFindCampaignsForPublicStats = jest.mocked(campaignRepository.findCampaignsForPublicStats);
const mockFindCampaignTableEntries = jest.mocked(campaignRepository.findCampaignTableEntries);
const mockFindAdminCampaignTableEntries = jest.mocked(campaignRepository.findAdminCampaignTableEntries);
const mockFindCampaignProgramId = jest.mocked(campaignRepository.findCampaignProgramId);
const mockGetUserRole = jest.mocked(getUserRole);
const mockIsAdmin = jest.mocked(isAdmin);
const mockGetLatestRateForCurrency = jest.mocked(getLatestRateForCurrency);
const mockGetAccessiblePrograms = jest.mocked(getAccessiblePrograms);

const expectSuccess = <T>(result: Result<T>) => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const setExchangeRates = (exchangeRates: Partial<Record<Currency, number>> = { CHF: 1, EUR: 1 }) => {
	mockGetLatestRateForCurrency.mockImplementation((currency: Currency) => {
		const rate = exchangeRates[currency];

		return Promise.resolve(
			rate === undefined
				? { success: false as const, error: 'No exchange rate found' }
				: { success: true as const, data: { currency, rate } },
		);
	});
};

describe('campaign public preview data', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		setExchangeRates();
	});

	test('getCampaignsForCmsJoin returns creator and currency with trimmed slug for active campaigns', async () => {
		mockFindCampaignsForCmsJoin.mockResolvedValue([
			{
				id: 'campaign-1',
				slug: ' holiday-fundraiser ',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: new Decimal(10_000),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(100) }],
			},
			{
				id: 'campaign-2',
				slug: '   ',
				currency: 'EUR',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: null,
				additionalAmountChf: null,
				contributions: [],
			},
		]);

		const campaigns = expectSuccess(await getCampaignsForCmsJoin());

		expect(campaigns).toEqual([
			{
				id: 'campaign-1',
				slug: 'holiday-fundraiser',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: 10_000,
				isActive: true,
			},
		]);
	});

	test('getCampaignsForCmsJoin with activity all includes inactive campaigns', async () => {
		mockFindCampaignsForCmsJoin.mockResolvedValue([
			{
				id: 'campaign-1',
				slug: 'active-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: new Decimal(10_000),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(100) }],
			},
			{
				id: 'campaign-2',
				slug: 'inactive-campaign',
				currency: 'EUR',
				endDate: new Date('2025-05-01T12:00:00.000Z'),
				goal: new Decimal(10_000),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(100) }],
			},
		]);

		const campaigns = expectSuccess(await getCampaignsForCmsJoin({ activity: 'all' }));

		expect(campaigns).toEqual([
			{
				id: 'campaign-1',
				slug: 'active-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: 10_000,
				isActive: true,
			},
			{
				id: 'campaign-2',
				slug: 'inactive-campaign',
				currency: 'EUR',
				endDate: new Date('2025-05-01T12:00:00.000Z'),
				goal: 10_000,
				isActive: false,
			},
		]);
	});

	test('getCampaignsForCmsJoin with activity inactive filters to ended or fully funded campaigns', async () => {
		mockFindCampaignsForCmsJoin.mockResolvedValue([
			{
				id: 'campaign-ended',
				slug: 'ended-campaign',
				currency: 'EUR',
				endDate: new Date('2025-05-01T12:00:00.000Z'),
				goal: new Decimal(10_000),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(100) }],
			},
			{
				id: 'campaign-funded',
				slug: 'funded-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: new Decimal(500),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(500) }],
			},
			{
				id: 'campaign-active',
				slug: 'active-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: new Decimal(10_000),
				additionalAmountChf: new Decimal(0),
				contributions: [{ amountChf: new Decimal(100) }],
			},
		]);

		const campaigns = expectSuccess(await getCampaignsForCmsJoin({ activity: 'inactive' }));

		expect(campaigns).toEqual([
			{
				id: 'campaign-ended',
				slug: 'ended-campaign',
				currency: 'EUR',
				endDate: new Date('2025-05-01T12:00:00.000Z'),
				goal: 10_000,
				isActive: false,
			},
			{
				id: 'campaign-funded',
				slug: 'funded-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: 500,
				isActive: false,
			},
		]);
	});

	test('getPublicCampaignStatsByIds computes collected amount and percentage', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(10_000),
				currency: 'CHF',
				additionalAmountChf: new Decimal(500),
				contributions: [{ amountChf: new Decimal(2_000) }, { amountChf: new Decimal(5_733) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(statsById).toEqual({
			'campaign-1': {
				contributionsCount: 2,
				daysLeft: 30,
				amountCollected: 8_233,
				percentageCollected: 82,
			},
		});
	});

	test('getPublicCampaignStatsByIds converts collected amounts using the campaign currency exchange rate', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		setExchangeRates({ EUR: 0.8 });
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(4_000),
				currency: 'EUR',
				additionalAmountChf: new Decimal(500),
				contributions: [{ amountChf: new Decimal(2_000) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(mockGetLatestRateForCurrency).toHaveBeenCalledWith('EUR');
		expect(statsById['campaign-1']).toEqual({
			contributionsCount: 1,
			daysLeft: 30,
			amountCollected: 2_000,
			percentageCollected: 50,
		});
	});

	test('getPublicCampaignStatsByIds reuses an exchange rate for campaigns with the same currency', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		setExchangeRates({ EUR: 0.8 });
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: null,
				currency: 'EUR',
				additionalAmountChf: null,
				contributions: [],
			},
			{
				id: 'campaign-2',
				endDate,
				goal: null,
				currency: 'EUR',
				additionalAmountChf: null,
				contributions: [],
			},
		]);

		expectSuccess(await getPublicCampaignStatsByIds(['campaign-1', 'campaign-2']));

		expect(mockGetLatestRateForCurrency).toHaveBeenCalledTimes(1);
		expect(mockGetLatestRateForCurrency).toHaveBeenCalledWith('EUR');
	});

	test('getPublicCampaignStatsByIds omits monetary stats when a non-CHF exchange rate is unavailable', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		setExchangeRates({});
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(2_000),
				currency: 'EUR',
				additionalAmountChf: null,
				contributions: [{ amountChf: new Decimal(1_000) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(mockGetLatestRateForCurrency).toHaveBeenCalledWith('EUR');
		expect(statsById['campaign-1']).toEqual({
			contributionsCount: 1,
			daysLeft: 30,
			amountCollected: null,
			percentageCollected: null,
		});
	});

	test('getPublicCampaignStatsByIds uses rate one for CHF without an exchange-rate lookup', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		setExchangeRates({});
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(2_000),
				currency: 'CHF',
				additionalAmountChf: null,
				contributions: [{ amountChf: new Decimal(1_000) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(mockGetLatestRateForCurrency).not.toHaveBeenCalled();
		expect(statsById['campaign-1']).toEqual({
			contributionsCount: 1,
			daysLeft: 30,
			amountCollected: 1_000,
			percentageCollected: 50,
		});
	});

	test('getPublicCampaignStatsByIds omits monetary stats when a non-CHF exchange rate is invalid', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		setExchangeRates({ EUR: 0 });
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(2_000),
				currency: 'EUR',
				additionalAmountChf: null,
				contributions: [{ amountChf: new Decimal(1_000) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(statsById['campaign-1']).toMatchObject({
			amountCollected: null,
			percentageCollected: null,
		});
	});

	test('getPublicCampaignStatsByIds omits percentage when campaign has no goal', async () => {
		const endDate = new Date('2025-07-15T12:00:00.000Z');
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: null,
				currency: 'CHF',
				additionalAmountChf: null,
				contributions: [{ amountChf: new Decimal(1_000) }],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(statsById['campaign-1']).toEqual({
			contributionsCount: 1,
			daysLeft: 30,
			amountCollected: 1_000,
			percentageCollected: null,
		});
	});

	test('getPublicCampaignStatsByIds clamps expired campaigns to zero days left', async () => {
		const endDate = new Date('2025-06-01T12:00:00.000Z');
		mockFindCampaignsForPublicStats.mockResolvedValue([
			{
				id: 'campaign-1',
				endDate,
				goal: new Decimal(1_000),
				currency: 'CHF',
				additionalAmountChf: null,
				contributions: [],
			},
		]);

		const statsById = expectSuccess(await getPublicCampaignStatsByIds(['campaign-1']));

		expect(statsById['campaign-1']?.daysLeft).toBe(0);
	});

	test('getPublicCampaignsWithStats returns empty stats map when stats query fails', async () => {
		mockFindCampaignsForPublicStats.mockRejectedValueOnce(new Error('stats unavailable'));

		const allResult = expectSuccess(
			await getPublicCampaignsWithStats([
				{
					id: 'campaign-1',
					slug: 'holiday-fundraiser',
					currency: 'CHF',
					endDate: new Date('2025-07-15T12:00:00.000Z'),
					goal: 10_000,
					isActive: true,
				},
			]),
		);

		expect(allResult.statsById).toEqual({});
		expect(allResult.campaigns).toHaveLength(1);
	});

	test('getPublicCampaignStatsByIds returns an empty map for blank ids', async () => {
		await expect(getPublicCampaignStatsByIds(['', '  '])).resolves.toEqual(resultOk({}));
		expect(mockFindCampaignsForPublicStats).not.toHaveBeenCalled();
	});
});

describe('getCampaignTableEntries', () => {
	const campaign = {
		id: 'campaign-1',
		slug: '  ',
		currency: 'EUR' as const,
		endDate: new Date('2025-07-15T12:00:00.000Z'),
		goal: null,
		additionalAmountChf: new Decimal(10),
		programId: 'program-1',
		program: { name: 'Program', slug: 'program', country: { isoCode: 'SL' as const } },
		contributor: { contact: { email: 'ada@example.com' } },
		createdAt: new Date('2025-01-01T00:00:00.000Z'),
		contributions: [{ amountChf: new Decimal(40) }],
	};

	beforeEach(() => {
		jest.clearAllMocks();
		setExchangeRates({ EUR: 2 });
		mockIsAdmin.mockResolvedValue(resultOk(true));
	});

	test('returns the author and the amount raised in the campaign currency', async () => {
		mockFindAdminCampaignTableEntries.mockResolvedValue([campaign, { ...campaign, id: 'campaign-2', contributor: null }]);

		const entries = expectSuccess(await getCampaignTableEntries('user-1'));

		expect(entries).toEqual([
			expect.objectContaining({
				id: 'campaign-1',
				slug: null,
				authorEmail: 'ada@example.com',
				country: 'SL',
				currency: 'EUR',
				amountCollected: 100,
			}),
			expect.objectContaining({ id: 'campaign-2', authorEmail: null }),
		]);
	});

	test('is only available to admins', async () => {
		mockIsAdmin.mockResolvedValue(resultFail('Permission denied'));

		await expect(getCampaignTableEntries('user-1')).resolves.toEqual(resultFail('Permission denied'));
		expect(mockFindAdminCampaignTableEntries).not.toHaveBeenCalled();
	});
});

describe('getAdminCampaignProgramIds', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockFindCampaignProgramId.mockResolvedValue({ programId: 'program-1' });
	});

	test('returns the program of the campaign to admins', async () => {
		mockGetUserRole.mockResolvedValue(resultOk(UserRole.admin));

		await expect(getAdminCampaignProgramIds('user-1', 'campaign-1')).resolves.toEqual(resultOk(['program-1']));
	});

	test('returns nothing to other users', async () => {
		mockGetUserRole.mockResolvedValue(resultOk(UserRole.user));

		await expect(getAdminCampaignProgramIds('user-1', 'campaign-1')).resolves.toEqual(resultOk([]));
		expect(mockFindCampaignProgramId).not.toHaveBeenCalled();
	});

	test('fails when the role cannot be read', async () => {
		mockGetUserRole.mockResolvedValue(resultFail('Could not get user role'));

		await expect(getAdminCampaignProgramIds('user-1', 'campaign-1')).resolves.toEqual(resultFail('Could not get user role'));
	});
});

describe('getProgramCampaignTableEntries', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		setExchangeRates();
	});

	test('returns the campaigns of a program the user operates', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(
			resultOk([
				{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.operator },
				{ programId: 'program-2', programName: 'Other', permission: ProgramPermission.operator },
			]),
		);
		mockFindCampaignTableEntries.mockResolvedValue([
			{
				id: 'campaign-1',
				slug: 'program-campaign',
				currency: 'CHF',
				endDate: new Date('2025-07-15T12:00:00.000Z'),
				goal: null,
				additionalAmountChf: null,
				programId: 'program-1',
				program: { name: 'Program', slug: 'program', country: { isoCode: 'SL' as const } },
				createdAt: new Date('2025-01-01T00:00:00.000Z'),
				contributions: [{ amountChf: new Decimal(41.2) }],
			},
		]);

		const result = expectSuccess(await getProgramCampaignTableEntries('user-1', 'program-1'));

		expect(result).toEqual({
			canListCampaigns: true,
			entries: [expect.objectContaining({ id: 'campaign-1', programName: 'Program', authorEmail: null })],
		});
		expect(mockFindCampaignTableEntries).toHaveBeenCalledWith(['program-1']);
	});

	test('does not load campaigns for program owners', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(
			resultOk([{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.owner }]),
		);

		const result = expectSuccess(await getProgramCampaignTableEntries('user-1', 'program-1'));

		expect(result).toEqual({ canListCampaigns: false, entries: [] });
		expect(mockFindCampaignTableEntries).not.toHaveBeenCalled();
	});

	test('fails for a program the user cannot access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(
			resultOk([{ programId: 'program-1', programName: 'Program', permission: ProgramPermission.operator }]),
		);

		const result = await getProgramCampaignTableEntries('user-1', 'program-2');

		expect(result).toEqual(resultFail('Access denied for this program'));
		expect(mockFindCampaignTableEntries).not.toHaveBeenCalled();
	});
});
