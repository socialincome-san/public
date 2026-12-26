import { Currency, PayoutInterval, PayoutStatus, ProgramPermission, UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';
import { PAYOUT_FORECAST_MONTHS_AHEAD } from './payout.types';

const mockGetAccessiblePrograms = jest.fn();
const mockGetLatestRates = jest.fn();
const mockGetProgramPayoutForecastSource = jest.fn();
const mockGetRecipientProgramAssignment = jest.fn();
const mockIsRecipientEligibleForPayout = jest.fn();
const mockFindPayout = jest.fn();
const mockFindPayoutForStatusUpdate = jest.fn();
const mockFindPayoutForUpdate = jest.fn();
const mockFindPayoutForDeletion = jest.fn();
const mockCreatePayout = jest.fn();
const mockUpdatePayout = jest.fn();
const mockUpdatePayoutStatus = jest.fn();
const mockDeletePayout = jest.fn();
const mockFindPayoutForRecipientStatusUpdate = jest.fn();
const mockFindPayoutByRecipientAndId = jest.fn();
const mockUpdatePayoutStatusByRecipient = jest.fn();
const mockCreatePayoutProcessPayouts = jest.fn();
const mockFindPaidOrConfirmedPayoutTotal = jest.fn();
const mockFindPayoutMobileMoneyProviderOptions = jest.fn();
const mockGetRecipientFilterOption = jest.fn();
const mockFindPayoutTableSource = jest.fn();

jest.mock('./payout.repository.write', () => ({
	createPayout: mockCreatePayout,
	updatePayout: mockUpdatePayout,
	updatePayoutStatus: mockUpdatePayoutStatus,
	deletePayout: mockDeletePayout,
	updatePayoutStatusByRecipient: mockUpdatePayoutStatusByRecipient,
	createPayoutProcessPayouts: mockCreatePayoutProcessPayouts,
}));

jest.mock('./payout.repository.read', () => ({
	findPayout: mockFindPayout,
	findPayoutForStatusUpdate: mockFindPayoutForStatusUpdate,
	findPayoutForUpdate: mockFindPayoutForUpdate,
	findPayoutForDeletion: mockFindPayoutForDeletion,
	findPayoutForRecipientStatusUpdate: mockFindPayoutForRecipientStatusUpdate,
	findPayoutByRecipientAndId: mockFindPayoutByRecipientAndId,
	findPayoutProcessRecipientPrograms: () => Promise.resolve([{ id: 'recipient-1', programId: 'program-1' }]),
	findExistingPayoutProcessRecipientIds: () => Promise.resolve([]),
	findPaidOrConfirmedPayoutTotal: mockFindPaidOrConfirmedPayoutTotal,
	findPayoutMobileMoneyProviderOptions: mockFindPayoutMobileMoneyProviderOptions,
	findPayoutTableSource: mockFindPayoutTableSource,
}));

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRates: mockGetLatestRates,
}));

jest.mock('@/modules/programs/program-reference.service', () => ({
	getProgramPayoutForecastSource: mockGetProgramPayoutForecastSource,
}));

jest.mock('@/modules/recipients/recipient.service', () => ({
	getRecipientAuditContext: (id: string, source: string) =>
		Promise.resolve({ success: true, data: { actor: { type: 'recipient', id, name: 'Ada Lovelace' }, source } }),
	getRecipientFilterOption: mockGetRecipientFilterOption,
	getRecipientProgramAssignment: mockGetRecipientProgramAssignment,
	recipientStatusService: {
		isRecipientEligibleForPayout: mockIsRecipientEligibleForPayout,
	},
}));

jest.mock('@/modules/local-partners/local-partner.service', () => ({
	getLocalPartnerIdBySlug: jest.fn(),
}));

jest.mock('@/lib/utils/now', () => ({
	now: () => new Date('2025-06-15T12:00:00.000Z'),
}));

import {
	createPayout,
	createPayoutProcessPayouts,
	deletePayout,
	getPaginatedPayoutTableView,
	getPaidOrConfirmedPayoutTotal,
	getPayout,
	getPayoutForecastTableView,
	getPublicPayoutForecastTableView,
	updatePayout,
	updatePayoutStatus,
	updatePayoutStatusByRecipient,
} from './payout.service';

const user: UserSession = {
	type: 'user',
	id: 'user-1',
	gender: null,
	email: null,
	firstName: 'Max',
	lastName: 'Operator',
	language: null,
	street: null,
	number: null,
	city: null,
	zip: null,
	country: null,
	role: UserRole.user,
	activeOrganization: null,
	organizations: [],
	programs: [],
	hasAnyOperatorProgramAccess: true,
	tablePageSize: 10,
};

const portal = { actor: { type: 'user', id: 'user-1', name: 'Max Operator' }, source: 'portal' };

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const expectFailure = (result: Result<unknown>, error: string): void => {
	expect(result.success).toBe(false);
	if (result.success) {
		throw new Error('Expected failure');
	}

	expect(result.error).toBe(error);
};

const baseProgram = {
	programDurationInMonths: 12,
	payoutPerInterval: 800,
	payoutInterval: PayoutInterval.monthly,
	country: { currency: Currency.SLE },
	recipients: [],
};

const operatorAccess = [
	{
		programId: 'program-1',
		programName: 'Program 1',
		permission: ProgramPermission.operator,
	},
];

const payoutInput = {
	recipientId: 'recipient-1',
	amount: 100,
	amountChf: 5,
	currency: Currency.SLE,
	status: PayoutStatus.paid,
	paymentAt: new Date('2025-06-01T00:00:00.000Z'),
	phoneNumber: null,
	comments: null,
};

describe('getPaidOrConfirmedPayoutTotal', () => {
	test('returns the CHF aggregate from the payout repository', async () => {
		mockFindPaidOrConfirmedPayoutTotal.mockResolvedValue({ _sum: { amountChf: 80 } });

		expect(await getPaidOrConfirmedPayoutTotal()).toEqual({ success: true, data: 80 });
	});
});

const payoutPayloadSource = {
	id: 'payout-1',
	amount: 100,
	amountChf: 5,
	currency: Currency.SLE,
	status: PayoutStatus.paid,
	paymentAt: payoutInput.paymentAt,
	phoneNumber: null,
	comments: null,
	recipient: {
		id: 'recipient-1',
		contact: { firstName: 'Ada', lastName: 'Lovelace' },
		program: { id: 'program-1', name: 'Program 1' },
	},
};

describe('payout forecasts', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetProgramPayoutForecastSource.mockResolvedValue({ success: true, data: baseProgram });
		mockGetLatestRates.mockResolvedValue({ success: true, data: { SLE: 24, USD: 1 } });
		mockIsRecipientEligibleForPayout.mockReturnValue({ success: true, data: true });
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
	});

	test('returns program errors for the public forecast', async () => {
		mockGetProgramPayoutForecastSource.mockResolvedValue({
			success: false,
			error: 'Program not found',
		});

		expectFailure(
			await getPublicPayoutForecastTableView('missing-program', PAYOUT_FORECAST_MONTHS_AHEAD),
			'Program not found',
		);
	});

	test('returns exchange-rate service errors', async () => {
		mockGetLatestRates.mockResolvedValue({
			success: false,
			error: 'Could not fetch latest exchange rates',
		});

		expectFailure(
			await getPublicPayoutForecastTableView('program-1', PAYOUT_FORECAST_MONTHS_AHEAD),
			'Could not fetch latest exchange rates',
		);
	});

	test('returns missing exchange rate when the program currency rate is absent', async () => {
		mockGetLatestRates.mockResolvedValue({ success: true, data: { USD: 1 } });

		expectFailure(
			await getPublicPayoutForecastTableView('program-1', PAYOUT_FORECAST_MONTHS_AHEAD),
			'Missing exchange rate',
		);
	});

	test('counts eligible recipients and excludes ineligible recipients', async () => {
		mockGetProgramPayoutForecastSource.mockResolvedValue({
			success: true,
			data: {
				...baseProgram,
				recipients: [
					{
						startDate: new Date('2025-01-01T00:00:00.000Z'),
						suspendedAt: null,
						payouts: [{ id: 'payout-1' }],
					},
					{
						startDate: new Date('2025-01-01T00:00:00.000Z'),
						suspendedAt: null,
						payouts: [],
					},
				],
			},
		});
		mockIsRecipientEligibleForPayout
			.mockReturnValueOnce({ success: true, data: true })
			.mockReturnValueOnce({ success: true, data: false });

		const data = expectSuccess(await getPublicPayoutForecastTableView('program-1', PAYOUT_FORECAST_MONTHS_AHEAD));

		expect(data.tableRows).toHaveLength(PAYOUT_FORECAST_MONTHS_AHEAD + 1);
		expect(data.tableRows[0]).toMatchObject({
			period: '2025-06',
			numberOfRecipients: 1,
			amountInProgramCurrency: 800,
			programCurrency: Currency.SLE,
		});
		expect(data.tableRows[0]?.amountUsd).toBeCloseTo(33.33, 1);
	});

	test('converts public forecast amounts into the selected display currency', async () => {
		mockGetLatestRates.mockResolvedValue({ success: true, data: { SLE: 24, USD: 1, EUR: 0.9 } });
		mockGetProgramPayoutForecastSource.mockResolvedValue({
			success: true,
			data: {
				...baseProgram,
				recipients: [{ startDate: new Date('2025-01-01T00:00:00.000Z'), suspendedAt: null, payouts: [] }],
			},
		});

		const data = expectSuccess(
			await getPublicPayoutForecastTableView('program-1', PAYOUT_FORECAST_MONTHS_AHEAD, Currency.EUR),
		);

		expect(data.tableRows[0]?.amountInProgramCurrency).toBe(800);
		expect(data.tableRows[0]?.amountUsd).toBeCloseTo(33.33, 1);
		expect(data.tableRows[0]?.amountInDisplayCurrency).toBe(30);
	});

	test('denies the private forecast without program access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: [] });

		expectFailure(
			await getPayoutForecastTableView('user-1', 'program-1', PAYOUT_FORECAST_MONTHS_AHEAD),
			'Access denied for this program',
		);
		expect(mockGetProgramPayoutForecastSource).not.toHaveBeenCalled();
	});
});

describe('getPaginatedPayoutTableView recipient filter', () => {
	const query = { page: 1, pageSize: 10, search: '', recipientId: 'recipient-1' };

	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
		mockFindPayoutMobileMoneyProviderOptions.mockResolvedValue([]);
		mockFindPayoutTableSource.mockResolvedValue({ payouts: [], totalCount: 0 });
	});

	test('filters by an accessible recipient and offers it as filter option', async () => {
		mockGetRecipientFilterOption.mockResolvedValue({
			success: true,
			data: { id: 'recipient-1', name: 'Aminata Kamara' },
		});

		const data = expectSuccess(await getPaginatedPayoutTableView('user-1', query));

		expect(mockGetRecipientFilterOption).toHaveBeenCalledWith('recipient-1', ['program-1']);
		expect(mockFindPayoutTableSource).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'recipient-1' }));
		expect(data.recipientFilterOptions).toEqual([{ id: 'recipient-1', name: 'Aminata Kamara' }]);
	});

	test('returns no payouts for a recipient without operator access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.owner }],
		});

		const data = expectSuccess(await getPaginatedPayoutTableView('user-1', query));

		expect(data.tableRows).toEqual([]);
		expect(mockGetRecipientFilterOption).not.toHaveBeenCalled();
		expect(mockFindPayoutTableSource).not.toHaveBeenCalled();
	});

	test('ignores a recipient outside the operated programs', async () => {
		mockGetRecipientFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(await getPaginatedPayoutTableView('user-1', query));

		expect(mockFindPayoutTableSource).toHaveBeenCalledWith(expect.objectContaining({ recipientId: undefined }));
		expect(data.recipientFilterOptions).toEqual([]);
	});
});

describe('payout writes', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
		mockGetRecipientProgramAssignment.mockResolvedValue({
			success: true,
			data: { id: 'recipient-1', programId: 'program-1', localPartnerId: 'partner-1' },
		});
		mockCreatePayout.mockResolvedValue(payoutPayloadSource);
	});

	test('creates a payout for a recipient in an operated program', async () => {
		const data = expectSuccess(await createPayout(user, payoutInput));

		expect(data).toMatchObject({
			id: 'payout-1',
			amount: 100,
			recipient: { id: 'recipient-1', programId: 'program-1' },
		});
		expect(mockCreatePayout).toHaveBeenCalledWith(portal, payoutInput);
	});

	test('denies payout creation without operator access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [
				{
					programId: 'program-1',
					programName: 'Program 1',
					permission: ProgramPermission.owner,
				},
			],
		});

		expectFailure(await createPayout(user, payoutInput), 'No edit access for this program');
		expect(mockCreatePayout).not.toHaveBeenCalled();
	});

	test('denies reading a payout without operator access', async () => {
		mockFindPayout.mockResolvedValue(payoutPayloadSource);
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [
				{
					programId: 'program-1',
					programName: 'Program 1',
					permission: ProgramPermission.owner,
				},
			],
		});

		expectFailure(await getPayout('user-1', 'payout-1'), 'Access denied to this payout');
	});

	test('denies reading a payout of a recipient without program', async () => {
		mockFindPayout.mockResolvedValue({
			...payoutPayloadSource,
			recipient: { ...payoutPayloadSource.recipient, program: null },
		});
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: [] });

		expectFailure(await getPayout('user-1', 'payout-1'), 'Access denied to this payout');
	});

	test('denies updating a payout without operator access', async () => {
		mockFindPayoutForUpdate.mockResolvedValue({ recipient: { programId: 'program-1' } });
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: [] });

		expectFailure(await updatePayout(user, { id: 'payout-1', ...payoutInput }), 'No edit permission for this payout');
		expect(mockUpdatePayout).not.toHaveBeenCalled();
	});

	test('updates a paid payout status for an operator', async () => {
		mockFindPayoutForStatusUpdate.mockResolvedValue({
			id: 'payout-1',
			status: PayoutStatus.paid,
			recipient: { programId: 'program-1' },
		});

		expect(expectSuccess(await updatePayoutStatus(user, 'payout-1', PayoutStatus.confirmed))).toBe(
			'Payout updated to "confirmed"',
		);
		expect(mockUpdatePayoutStatus).toHaveBeenCalledWith(portal, 'payout-1', PayoutStatus.confirmed);
	});

	test('denies status updates without operator access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: [] });
		mockFindPayoutForStatusUpdate.mockResolvedValue({
			id: 'payout-1',
			status: PayoutStatus.paid,
			recipient: { programId: 'program-1' },
		});

		expectFailure(await updatePayoutStatus(user, 'payout-1', PayoutStatus.confirmed), 'Access denied for this payout');
	});

	test('only deletes failed payouts', async () => {
		mockFindPayoutForDeletion.mockResolvedValue({
			id: 'payout-1',
			status: PayoutStatus.paid,
			recipient: { programId: 'program-1' },
		});

		expectFailure(await deletePayout(user, 'payout-1'), 'Only payouts with status "failed" can be deleted');
		expect(mockDeletePayout).not.toHaveBeenCalled();
	});

	test('deletes a failed payout as the session user', async () => {
		mockFindPayoutForDeletion.mockResolvedValue({
			id: 'payout-1',
			status: PayoutStatus.failed,
			recipient: { programId: 'program-1' },
		});
		mockDeletePayout.mockResolvedValue({ id: 'payout-1' });

		expectSuccess(await deletePayout(user, 'payout-1'));
		expect(mockDeletePayout).toHaveBeenCalledWith(portal, 'payout-1');
	});

	test('attributes confirmations from the app to the recipient', async () => {
		mockFindPayoutForRecipientStatusUpdate.mockResolvedValue({ id: 'payout-1', status: PayoutStatus.paid });
		mockUpdatePayoutStatusByRecipient.mockResolvedValue(payoutPayloadSource);

		await updatePayoutStatusByRecipient('recipient-1', 'payout-1', PayoutStatus.confirmed, null);

		expect(mockUpdatePayoutStatusByRecipient).toHaveBeenCalledWith(
			{ actor: { type: 'recipient', id: 'recipient-1', name: 'Ada Lovelace' }, source: 'mobile-app' },
			'payout-1',
			PayoutStatus.confirmed,
			null,
		);
	});

	test('lets recipients resolve a contested payout', async () => {
		mockFindPayoutForRecipientStatusUpdate.mockResolvedValue({ id: 'payout-1', status: PayoutStatus.contested });
		mockUpdatePayoutStatusByRecipient.mockResolvedValue(payoutPayloadSource);

		expectSuccess(await updatePayoutStatusByRecipient('recipient-1', 'payout-1', PayoutStatus.confirmed, null));
	});

	test.each([
		[PayoutStatus.confirmed, PayoutStatus.contested],
		[PayoutStatus.failed, PayoutStatus.confirmed],
	])('rejects recipient changes from %s to %s', async (from, to) => {
		mockFindPayoutForRecipientStatusUpdate.mockResolvedValue({ id: 'payout-1', status: from });

		expectFailure(
			await updatePayoutStatusByRecipient('recipient-1', 'payout-1', to, null),
			'Payout status cannot be changed',
		);
		expect(mockUpdatePayoutStatusByRecipient).not.toHaveBeenCalled();
	});

	test('treats a repeated recipient status as a no-op success', async () => {
		mockFindPayoutForRecipientStatusUpdate.mockResolvedValue({ id: 'payout-1', status: PayoutStatus.confirmed });
		mockFindPayoutByRecipientAndId.mockResolvedValue({ ...payoutPayloadSource, status: PayoutStatus.confirmed });

		expectSuccess(await updatePayoutStatusByRecipient('recipient-1', 'payout-1', PayoutStatus.confirmed, null));
		expect(mockUpdatePayoutStatusByRecipient).not.toHaveBeenCalled();
	});

	test('marks payouts created by a payout process', async () => {
		const preview = {
			recipientId: 'recipient-1',
			amount: 100,
			amountChf: null,
			currency: Currency.SLE,
			status: PayoutStatus.paid,
			paymentAt: new Date('2025-06-01T00:00:00.000Z'),
			phoneNumber: '+23270000001',
			firstName: 'Ada',
			lastName: 'Lovelace',
		};

		expectSuccess(await createPayoutProcessPayouts(user, [preview], preview.paymentAt));
		expect(mockCreatePayoutProcessPayouts).toHaveBeenCalledWith({ ...portal, metadata: { operation: 'payout-process' } }, [
			preview,
		]);
	});
});
