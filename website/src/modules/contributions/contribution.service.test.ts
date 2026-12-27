import { ContributionStatus, Currency, PaymentEventType, ProgramPermission } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type * as ContributionRepository from './contribution.repository.read';
import type * as ContributionService from './contribution.service';
import type {
	ContributionPaginatedTableView,
	ContributionSourceTotals,
	ContributionTableQuery,
	GlobeContribution,
} from './contribution.types';

type ContributionRow = {
	id: string;
	amount: string;
	currency: string;
	createdAt: Date;
	contributor: {
		contact: {
			address: { country: string | null } | null;
		} | null;
	};
};

type FindManyQuery = {
	where: {
		status: string;
		createdAt: { gte: Date };
	};
	select: Record<string, unknown>;
	orderBy: { createdAt: string };
	take: number;
};

const mockFindMany = jest.fn<Promise<ContributionRow[]>, [FindManyQuery]>();
const mockCount = jest.fn<Promise<number>, [unknown]>();
const mockFindUnique = jest.fn<Promise<{ createdAt: Date } | null>, [unknown]>();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		contribution: { findMany: mockFindMany, count: mockCount, findUnique: mockFindUnique },
	},
}));

jest.mock('@/lib/types/country', () => ({
	getCountryNameByCode: (code: string) => `Country(${code})`,
	isValidCountryCode: (code: string) => Boolean(code),
}));

const mockGetAccessiblePrograms = jest.fn();
const mockGetContributorFilterOption = jest.fn();
const mockFindCampaignsByProgramIds = jest.fn();
const mockFindContributionTableSource = jest.fn();
const mockGroupSucceededContributionTotalsBySource = jest.fn();
const mockFindPaymentEventByTransactionId = jest.fn();
const mockUpdateContributionFromStripe = jest.fn();

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

jest.mock('@/modules/contributors/contributor.service', () => ({
	findContributorById: jest.fn(),
	getContributorFilterOption: mockGetContributorFilterOption,
	getEditableContributorOptions: jest.fn(),
	isEditableContributor: jest.fn(),
}));

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({
	getCampaigns: jest.fn().mockResolvedValue({ success: true, data: [] }),
}));

jest.mock('./contribution.repository.write', () => ({
	updateContributionFromStripe: mockUpdateContributionFromStripe,
}));

jest.mock('./contribution.repository.read', () => ({
	...jest.requireActual<typeof ContributionRepository>('./contribution.repository.read'),
	findCampaignsByProgramIds: mockFindCampaignsByProgramIds,
	findContributionTableSource: mockFindContributionTableSource,
	findPaymentEventByTransactionId: mockFindPaymentEventByTransactionId,
	groupSucceededContributionTotalsBySource: mockGroupSucceededContributionTotalsBySource,
}));

const makeRow = (overrides: Partial<ContributionRow> = {}): ContributionRow => ({
	id: 'cid-1',
	amount: '42.0000',
	currency: 'CHF',
	createdAt: new Date('2026-08-10T14:32:00.000Z'),
	contributor: {
		contact: {
			address: { country: 'CH' },
		},
	},
	...overrides,
});

const getFindManyQuery = () => {
	const query = mockFindMany.mock.calls.at(-1)?.[0];
	if (!query) {
		throw new Error('Expected contribution.findMany to be called.');
	}

	return query;
};

const expectSuccess = <T>(result: Result<T>) => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

let getRecentSuccessfulContributions: (days: number) => Promise<Result<GlobeContribution[]>>;
let getSucceededContributionSourceTotals: (dateRange?: { gte: Date; lt: Date }) => Promise<Result<ContributionSourceTotals>>;
let getPaginatedTableView: (
	userId: string,
	query: ContributionTableQuery,
) => Promise<Result<ContributionPaginatedTableView>>;
let hasSucceededContributionsBefore: typeof ContributionService.hasSucceededContributionsBefore;
let hasOtherSucceededContributions: typeof ContributionService.hasOtherSucceededContributions;
let hasContributionsByEmail: typeof ContributionService.hasContributionsByEmail;
let hasContributionsByContactId: typeof ContributionService.hasContributionsByContactId;
let getSucceededContributionYears: (contributorId: string) => Promise<Result<number[]>>;
let upsertFromStripeEvent: typeof ContributionService.upsertFromStripeEvent;
let getContributionCampaignIdByTransactionId: typeof ContributionService.getContributionCampaignIdByTransactionId;

beforeAll(async () => {
	({
		getRecentSuccessfulContributions,
		getSucceededContributionSourceTotals,
		getPaginatedTableView,
		hasSucceededContributionsBefore,
		hasOtherSucceededContributions,
		hasContributionsByEmail,
		hasContributionsByContactId,
		getSucceededContributionYears,
		upsertFromStripeEvent,
		getContributionCampaignIdByTransactionId,
	} = await import('./contribution.service'));
});

describe('getSucceededContributionSourceTotals', () => {
	beforeEach(() => {
		mockGroupSucceededContributionTotalsBySource.mockReset();
	});

	it('returns CHF totals for each source and fills missing sources with zero', async () => {
		mockGroupSucceededContributionTotalsBySource.mockResolvedValue([
			{ sourceType: 'individual', _sum: { amountChf: '125.5' } },
			{ sourceType: 'foundation_grant', _sum: { amountChf: null } },
		]);

		expect(await getSucceededContributionSourceTotals()).toEqual({
			success: true,
			data: { individual: 125.5, foundation_grant: 0, corporate_partner: 0 },
		});
		expect(mockGroupSucceededContributionTotalsBySource).toHaveBeenCalledWith(undefined);
	});
});

describe('hasSucceededContributionsBefore', () => {
	const before = new Date('2026-10-20T08:00:00.000Z');

	it('counts only succeeded contributions of the contributor created before the given time', async () => {
		mockCount.mockResolvedValueOnce(2);

		expect(expectSuccess(await hasSucceededContributionsBefore('contributor-1', before))).toBe(true);
		expect(mockCount).toHaveBeenLastCalledWith({
			where: { contributorId: 'contributor-1', status: 'succeeded', createdAt: { lt: before } },
		});
	});

	it('is false without earlier contributions', async () => {
		mockCount.mockResolvedValueOnce(0);

		expect(expectSuccess(await hasSucceededContributionsBefore('contributor-1', before))).toBe(false);
	});
});

describe('hasOtherSucceededContributions', () => {
	const createdAt = new Date('2026-12-01T08:00:00.000Z');
	const newerIgnoredSince = new Date('2026-11-26T12:00:00.000Z');

	beforeEach(() => {
		mockFindUnique.mockResolvedValue({ createdAt });
	});

	it('counts older succeeded contributions, and newer ones created before the given time', async () => {
		mockCount.mockResolvedValueOnce(1);

		expect(expectSuccess(await hasOtherSucceededContributions('contributor-1', 'contribution-1', newerIgnoredSince))).toBe(
			true,
		);
		expect(mockFindUnique).toHaveBeenLastCalledWith({ where: { id: 'contribution-1' }, select: { createdAt: true } });
		expect(mockCount).toHaveBeenLastCalledWith({
			where: {
				contributorId: 'contributor-1',
				status: 'succeeded',
				id: { not: 'contribution-1' },
				OR: [
					{ createdAt: { lt: createdAt } },
					{ createdAt, id: { lt: 'contribution-1' } },
					{ createdAt: { lt: newerIgnoredSince } },
				],
			},
		});
	});

	it('is false when no other contribution counts', async () => {
		mockCount.mockResolvedValueOnce(0);

		expect(expectSuccess(await hasOtherSucceededContributions('contributor-1', 'contribution-1', newerIgnoredSince))).toBe(
			false,
		);
	});

	it('returns an error when the contribution does not exist', async () => {
		mockFindUnique.mockResolvedValueOnce(null);

		expect(await hasOtherSucceededContributions('contributor-1', 'contribution-1', newerIgnoredSince)).toEqual({
			success: false,
			error: 'Could not find contribution',
		});
	});
});

describe('hasContributionsByEmail', () => {
	it('counts contributions in the given statuses for the address, whatever its case', async () => {
		mockCount.mockResolvedValueOnce(1);

		expect(expectSuccess(await hasContributionsByEmail('Ada@Example.com', ['pending', 'succeeded']))).toBe(true);
		expect(mockCount).toHaveBeenLastCalledWith({
			where: {
				status: { in: ['pending', 'succeeded'] },
				contributor: { contact: { email: { equals: 'Ada@Example.com', mode: 'insensitive' } } },
			},
		});
	});

	it('is false for an address without contributions', async () => {
		mockCount.mockResolvedValueOnce(0);

		expect(expectSuccess(await hasContributionsByEmail('ada@example.com', ['succeeded']))).toBe(false);
	});
});

describe('hasContributionsByContactId', () => {
	it('counts contributions in the given statuses for the contributor of the contact', async () => {
		mockCount.mockResolvedValueOnce(1);

		expect(expectSuccess(await hasContributionsByContactId('contact-1', ['succeeded']))).toBe(true);
		expect(mockCount).toHaveBeenLastCalledWith({
			where: { status: { in: ['succeeded'] }, contributor: { contactId: 'contact-1' } },
		});
	});
});

describe('getSucceededContributionYears', () => {
	beforeEach(() => {
		mockFindMany.mockReset();
	});

	it('lists every year with a succeeded contribution once, newest first', async () => {
		mockFindMany.mockResolvedValueOnce([
			makeRow({ createdAt: new Date(2026, 7, 10) }),
			makeRow({ createdAt: new Date(2026, 1, 3) }),
			makeRow({ createdAt: new Date(2023, 5, 1) }),
		]);

		expect(expectSuccess(await getSucceededContributionYears('contributor-1'))).toEqual([2026, 2023]);
		expect(mockFindMany).toHaveBeenLastCalledWith({
			where: { contributorId: 'contributor-1', status: 'succeeded' },
			select: { createdAt: true },
			orderBy: { createdAt: 'desc' },
		});
	});

	it('is empty without succeeded contributions', async () => {
		mockFindMany.mockResolvedValueOnce([]);

		expect(expectSuccess(await getSucceededContributionYears('contributor-1'))).toEqual([]);
	});
});

describe('getRecentSuccessfulContributions', () => {
	const consoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

	beforeEach(() => {
		mockFindMany.mockReset();
		consoleWarn.mockClear();
	});

	const fixedTime = process.env.NEXT_PUBLIC_FIXED_TIME;

	beforeAll(() => {
		process.env.NEXT_PUBLIC_FIXED_TIME = '2026-08-19T00:00:00.000Z';
	});

	afterAll(() => {
		consoleWarn.mockRestore();
		if (fixedTime === undefined) {
			delete process.env.NEXT_PUBLIC_FIXED_TIME;
		} else {
			process.env.NEXT_PUBLIC_FIXED_TIME = fixedTime;
		}
	});

	const cutoff = new Date('2026-08-05T00:00:00.000Z');

	it('queries only succeeded contributions created within the given days', async () => {
		mockFindMany.mockResolvedValue([]);
		await getRecentSuccessfulContributions(14);

		const { where } = getFindManyQuery();
		expect(where.status).toBe('succeeded');
		expect(where.createdAt).toEqual({ gte: cutoff });
	});

	it('orders by createdAt descending', async () => {
		mockFindMany.mockResolvedValue([]);
		await getRecentSuccessfulContributions(14);

		expect(getFindManyQuery().orderBy).toEqual({ createdAt: 'desc' });
	});

	it('caps the public contribution payload', async () => {
		mockFindMany.mockResolvedValue([]);
		await getRecentSuccessfulContributions(14);

		expect(getFindManyQuery().take).toBe(200);
	});

	it('selects only the public globe fields', async () => {
		mockFindMany.mockResolvedValue([]);
		await getRecentSuccessfulContributions(14);

		const { select } = getFindManyQuery();

		expect(select).toHaveProperty('amount', true);
		expect(select).toHaveProperty('currency', true);
		expect(select).toHaveProperty('createdAt', true);
		expect(select).not.toHaveProperty('id');
		expect(select).not.toHaveProperty('amountChf');
		expect(select).not.toHaveProperty('feesChf');
		expect(select).not.toHaveProperty('legacyFirestoreId');
	});

	it('loads the country through contributor → contact → address', async () => {
		mockFindMany.mockResolvedValue([]);
		await getRecentSuccessfulContributions(14);

		const { select } = getFindManyQuery();

		expect(select).toHaveProperty('contributor');
	});

	it('maps a database row to the public GlobeContribution DTO', async () => {
		mockFindMany.mockResolvedValue([makeRow()]);
		const contributions = expectSuccess(await getRecentSuccessfulContributions(14));

		expect(contributions).toHaveLength(1);
		const dto = contributions[0];
		expect(dto?.key).toBe('contribution-0');
		expect(dto?.amount).toBe(42);
		expect(dto?.currency).toBe('CHF');
		expect(dto?.contributedAt).toBe('2026-08-10T14:32:00.000Z');
		expect(dto?.countryCode).toBe('CH');
		expect(dto?.countryName).toBe('Country(CH)');
	});

	it('excludes contributions without a country and logs the skipped count', async () => {
		mockFindMany.mockResolvedValue([
			makeRow({ contributor: { contact: { address: { country: null } } } }),
			makeRow({ id: 'cid-2' }),
		]);
		const contributions = expectSuccess(await getRecentSuccessfulContributions(14));

		expect(contributions).toHaveLength(1);
		expect(contributions[0]?.key).toBe('contribution-0');
		expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining('Skipped 1'));
	});

	it('excludes contributions with no address at all', async () => {
		mockFindMany.mockResolvedValue([makeRow({ contributor: { contact: { address: null } } })]);
		const contributions = expectSuccess(await getRecentSuccessfulContributions(14));

		expect(contributions).toHaveLength(0);
		expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining('Skipped 1'));
	});

	it('returns an empty array without error when no contributions exist', async () => {
		mockFindMany.mockResolvedValue([]);
		const contributions = expectSuccess(await getRecentSuccessfulContributions(14));

		expect(contributions).toEqual([]);
	});

	it('returns a service failure when the database throws', async () => {
		mockFindMany.mockRejectedValue(new Error('DB unavailable'));
		const result = await getRecentSuccessfulContributions(14);

		expect(result.success).toBe(false);
	});

	it('does not expose contributor ID in the DTO', async () => {
		mockFindMany.mockResolvedValue([makeRow()]);
		const contributions = expectSuccess(await getRecentSuccessfulContributions(14));

		const dto = contributions[0] as Record<string, unknown>;
		expect(dto).not.toHaveProperty('id');
		expect(dto).not.toHaveProperty('contributorId');
		expect(dto).not.toHaveProperty('email');
		expect(dto).not.toHaveProperty('firstName');
		expect(dto).not.toHaveProperty('lastName');
	});
});

describe('getPaginatedTableView contributor filter', () => {
	const query = { page: 1, pageSize: 10, search: '', contributorId: 'contributor-1' };

	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.operator }],
		});
		mockFindCampaignsByProgramIds.mockResolvedValue([
			{ id: 'campaign-1', slug: null, program: { id: 'program-1', name: 'Program 1' } },
		]);
		mockFindContributionTableSource.mockResolvedValue({ contributions: [], totalCount: 0 });
	});

	test('filters by an accessible contributor and offers it as filter option', async () => {
		mockGetContributorFilterOption.mockResolvedValue({ success: true, data: { id: 'contributor-1', name: 'Ada Lovelace' } });

		const data = expectSuccess(await getPaginatedTableView('user-1', query));

		expect(mockGetContributorFilterOption).toHaveBeenCalledWith('contributor-1', ['program-1']);
		expect(mockFindContributionTableSource).toHaveBeenCalledWith(
			expect.objectContaining({ campaignIds: ['campaign-1'], contributorId: 'contributor-1' }),
		);
		expect(data.filterOptions.contributors).toEqual([{ value: 'contributor-1', label: 'Ada Lovelace' }]);
	});

	test('labels contributions and filter options of slugless campaigns with the campaign id', async () => {
		mockGetContributorFilterOption.mockResolvedValue({ success: true, data: null });
		mockFindContributionTableSource.mockResolvedValue({
			contributions: [
				{
					id: 'contribution-1',
					contributor: { contact: null },
					amount: 41.2,
					currency: 'CHF',
					campaign: { id: 'campaign-1', slug: null, program: { name: 'Program 1' } },
					paymentEvent: null,
					createdAt: new Date('2025-01-01T00:00:00.000Z'),
				},
			],
			totalCount: 1,
		});

		const data = expectSuccess(await getPaginatedTableView('user-1', query));

		expect(data.filterOptions.campaigns).toEqual([{ value: 'campaign-1', label: 'Campaign campaign-1' }]);
		expect(data.tableRows[0]?.campaignTitle).toBe('Campaign campaign-1');
	});

	test('ignores a contributor outside the operated programs', async () => {
		mockGetContributorFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(await getPaginatedTableView('user-1', query));

		expect(mockFindContributionTableSource).toHaveBeenCalledWith(expect.objectContaining({ contributorId: undefined }));
		expect(data.filterOptions.contributors).toEqual([]);
	});

	test('returns no contributions without operator access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.owner }],
		});

		const data = expectSuccess(await getPaginatedTableView('user-1', query));

		expect(data.tableRows).toEqual([]);
		expect(mockGetContributorFilterOption).not.toHaveBeenCalled();
		expect(mockFindContributionTableSource).not.toHaveBeenCalled();
	});
});

describe('upsertFromStripeEvent checkout session id', () => {
	const audit = { actor: { type: 'system' as const, id: 'stripe-webhook' }, source: 'system' as const };
	const contributionData = {
		contributorId: 'contributor-1',
		amount: 50,
		currency: Currency.CHF,
		amountChf: 50,
		feesChf: 1,
		status: ContributionStatus.succeeded,
		campaignId: 'campaign-1',
		createdAt: new Date('2026-10-01T00:00:00.000Z'),
	};
	const chargeMetadata = { chargeId: 'ch_1', customerId: 'cus_1', paymentIntentId: 'pi_1', balanceTransactionId: 'txn_1' };
	const paymentEvent = (metadata: Record<string, unknown>) => ({
		type: PaymentEventType.stripe,
		transactionId: 'ch_1',
		metadata,
	});
	const storePaymentEvent = (metadata: unknown) =>
		mockFindPaymentEventByTransactionId.mockResolvedValue({
			id: 'event-1',
			metadata,
			contribution: { id: 'contribution-1', status: ContributionStatus.pending },
		});

	beforeEach(() => {
		jest.clearAllMocks();
		mockUpdateContributionFromStripe.mockResolvedValue({ ...contributionData, id: 'contribution-1' });
	});

	it('keeps the stored id when a later charge event has none', async () => {
		storePaymentEvent({ chargeId: 'ch_1', checkoutSessionId: 'cs_stored' });

		expectSuccess(await upsertFromStripeEvent(audit, contributionData, paymentEvent(chargeMetadata)));

		expect(mockUpdateContributionFromStripe).toHaveBeenCalledWith(
			audit,
			'contribution-1',
			contributionData,
			paymentEvent({ ...chargeMetadata, checkoutSessionId: 'cs_stored' }),
			{ status: ContributionStatus.pending, metadata: { chargeId: 'ch_1', checkoutSessionId: 'cs_stored' } },
		);
	});

	it('keeps where the checkout started when a later charge event does not say', async () => {
		storePaymentEvent({ chargeId: 'ch_1', checkoutSessionId: 'cs_stored', source: 'portal' });

		expectSuccess(await upsertFromStripeEvent(audit, contributionData, paymentEvent(chargeMetadata)));

		expect(mockUpdateContributionFromStripe).toHaveBeenCalledWith(
			audit,
			'contribution-1',
			contributionData,
			paymentEvent({ ...chargeMetadata, checkoutSessionId: 'cs_stored', source: 'portal' }),
			{
				status: ContributionStatus.pending,
				metadata: { chargeId: 'ch_1', checkoutSessionId: 'cs_stored', source: 'portal' },
			},
		);
	});

	it('writes the id of the new charge event over the stored one', async () => {
		storePaymentEvent({ chargeId: 'ch_1', checkoutSessionId: 'cs_stored' });
		const withNewId = paymentEvent({ ...chargeMetadata, checkoutSessionId: 'cs_new' });

		expectSuccess(await upsertFromStripeEvent(audit, contributionData, withNewId));

		expect(mockUpdateContributionFromStripe).toHaveBeenCalledWith(audit, 'contribution-1', contributionData, withNewId, {
			status: ContributionStatus.pending,
			metadata: { chargeId: 'ch_1', checkoutSessionId: 'cs_stored' },
		});
	});

	it('asks for a retry instead of writing a pending snapshot over a stored outcome', async () => {
		mockFindPaymentEventByTransactionId.mockResolvedValue({
			id: 'event-1',
			metadata: { chargeId: 'ch_1' },
			contribution: { id: 'contribution-1', status: ContributionStatus.failed },
		});

		expect(
			await upsertFromStripeEvent(
				audit,
				{ ...contributionData, status: ContributionStatus.pending },
				paymentEvent(chargeMetadata),
			),
		).toMatchObject({ success: false, status: 409 });
		expect(mockUpdateContributionFromStripe).not.toHaveBeenCalled();
	});

	it('asks for a retry when a parallel webhook changed the charge meanwhile', async () => {
		storePaymentEvent({ chargeId: 'ch_1' });
		mockUpdateContributionFromStripe.mockResolvedValue(null);

		expect(await upsertFromStripeEvent(audit, contributionData, paymentEvent(chargeMetadata))).toMatchObject({
			success: false,
			status: 409,
		});
	});

	it('keeps the stored campaign when the campaign of the charge is only a guess', async () => {
		storePaymentEvent({ chargeId: 'ch_1' });

		expectSuccess(
			await upsertFromStripeEvent(audit, contributionData, paymentEvent(chargeMetadata), { keepStoredCampaign: true }),
		);

		expect(mockUpdateContributionFromStripe).toHaveBeenCalledWith(
			audit,
			'contribution-1',
			{ ...contributionData, campaignId: undefined },
			paymentEvent(chargeMetadata),
			{ status: ContributionStatus.pending, metadata: { chargeId: 'ch_1' } },
		);
	});

	it('adds no id when none is stored', async () => {
		storePaymentEvent(null);

		expectSuccess(await upsertFromStripeEvent(audit, contributionData, paymentEvent(chargeMetadata)));

		expect(mockUpdateContributionFromStripe.mock.calls[0]).toStrictEqual([
			audit,
			'contribution-1',
			contributionData,
			paymentEvent(chargeMetadata),
			{ status: ContributionStatus.pending, metadata: null },
		]);
	});
});

describe('getContributionCampaignIdByTransactionId', () => {
	const storeContribution = (contributorId: string) =>
		mockFindPaymentEventByTransactionId.mockResolvedValue({
			id: 'payment-event-1',
			metadata: {},
			contribution: { id: 'contribution-1', status: ContributionStatus.succeeded, contributorId, campaignId: 'campaign-1' },
		});

	it('returns the campaign of a contribution already booked for the contributor, also once it succeeded', async () => {
		storeContribution('contributor-1');

		expect(expectSuccess(await getContributionCampaignIdByTransactionId('1731700000', 'contributor-1'))).toBe('campaign-1');
	});

	it('ignores a contribution of another contributor', async () => {
		storeContribution('contributor-2');

		expect(expectSuccess(await getContributionCampaignIdByTransactionId('1731700000', 'contributor-1'))).toBeUndefined();
	});
});
