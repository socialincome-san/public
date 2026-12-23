import { Gender, PayoutInterval, ProgramPermission, UserRole } from '@/generated/prisma/enums';
import type { Session } from '@/modules/auth/auth.types';

const mockGetAccessiblePrograms = jest.fn();
const mockFindRecipientsForBulkUpdate = jest.fn();
const mockBulkUpdateRecipientStartDates = jest.fn();
const mockBulkUpdateRecipientGenders = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {},
}));

jest.mock('@/generated/prisma/client', () => ({
	Prisma: {},
	SurveyStatus: {},
}));

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

jest.mock('./recipient.repository.read', () => ({
	findRecipientsForBulkUpdate: mockFindRecipientsForBulkUpdate,
}));

jest.mock('./recipient.repository.write', () => ({
	updateRecipientStartDatesBulk: mockBulkUpdateRecipientStartDates,
	updateRecipientGendersBulk: mockBulkUpdateRecipientGenders,
}));

import { bulkUpdateRecipientStartDateSchema } from './recipient.schemas';
import { bulkUpdateRecipientGenders, bulkUpdateRecipientStartDates } from './recipient.service';

const userSession: Session = {
	type: 'user',
	id: 'user-1',
	gender: null,
	email: 'ops@socialincome.org',
	firstName: 'Ops',
	lastName: 'User',
	language: 'en',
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
};

const operatorAccess = { success: true, data: [{ programId: 'prog-1', permission: ProgramPermission.operator }] };
const audit = { actor: { type: 'user', id: 'user-1', name: 'Ops User' }, source: 'portal' };
const pastDate = new Date('2020-01-15T12:00:00.000Z');
const futureDate = new Date('2100-01-15T12:00:00.000Z');

const notStopped = { suspendedAt: null, interruptedAt: null };

const makeRecipient = (overrides: { id: string; startDate?: Date | null; gender?: Gender | null }) => ({
	id: overrides.id,
	programId: 'prog-1',
	startDate: overrides.startDate ?? null,
	suspendedAt: null,
	interruptedAt: null,
	contact: { gender: overrides.gender ?? null },
	program: { programDurationInMonths: 36, payoutInterval: PayoutInterval.monthly },
	payouts: [],
});

describe('recipient bulk updates', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('needs an explicit start date, so a missing one does not clear it', () => {
		expect(bulkUpdateRecipientStartDateSchema.safeParse({ updates: [{ recipientId: 'rec-1' }] }).success).toBe(false);
		expect(
			bulkUpdateRecipientStartDateSchema.safeParse({ updates: [{ recipientId: 'rec-1', startDate: null }] }).success,
		).toBe(true);
	});

	test('rejects non-user sessions', async () => {
		const partnerSession: Session = {
			type: 'local-partner',
			id: 'partner-1',
			name: 'Partner',
			focuses: [],
			gender: null,
			email: 'p@example.com',
			firstName: null,
			lastName: null,
			language: 'en',
			street: null,
			number: null,
			city: null,
			zip: null,
			country: null,
		};

		const result = await bulkUpdateRecipientStartDates(partnerSession, {
			updates: [{ recipientId: 'rec-1', startDate: new Date('2026-11-15T12:00:00.000Z') }],
		});

		expect(result).toEqual({ success: false, error: 'Permission denied', status: undefined });
	});

	test('rejects bulk start date update if user lacks operator permission on any target recipient', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'prog-1', permission: ProgramPermission.owner }],
		});
		mockFindRecipientsForBulkUpdate.mockResolvedValue([makeRecipient({ id: 'rec-1' })]);

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [{ recipientId: 'rec-1', startDate: new Date('2026-11-15T12:00:00.000Z') }],
		});

		expect(result).toEqual({ success: false, error: 'Permission denied', status: undefined });
		expect(mockBulkUpdateRecipientStartDates).not.toHaveBeenCalled();
	});

	test('writes start dates in one batch and returns the previous values for undo', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([
			makeRecipient({ id: 'rec-1' }),
			makeRecipient({ id: 'rec-2', startDate: futureDate }),
		]);

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [
				{ recipientId: 'rec-1', startDate: pastDate },
				{ recipientId: 'rec-2', startDate: pastDate },
			],
		});

		expect(result).toEqual({
			success: true,
			data: {
				updatedCount: 2,
				skippedCount: 0,
				undoUpdates: [
					{ recipientId: 'rec-1', startDate: null, replaces: pastDate },
					{ recipientId: 'rec-2', startDate: futureDate, replaces: pastDate },
				],
			},
		});
		expect(mockBulkUpdateRecipientStartDates.mock.calls).toEqual([
			[
				audit,
				[
					{ recipientId: 'rec-1', programId: 'prog-1', ...notStopped, from: null, to: pastDate },
					{ recipientId: 'rec-2', programId: 'prog-1', ...notStopped, from: futureDate, to: pastDate },
				],
			],
		]);
	});

	test('skips recipients that are not future even if the client sends them', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([
			makeRecipient({ id: 'active', startDate: pastDate }),
			{ ...makeRecipient({ id: 'suspended', startDate: pastDate }), suspendedAt: pastDate },
			{ ...makeRecipient({ id: 'interrupted' }), interruptedAt: pastDate },
			makeRecipient({ id: 'future' }),
		]);

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [
				{ recipientId: 'active', startDate: futureDate },
				{ recipientId: 'suspended', startDate: futureDate },
				{ recipientId: 'interrupted', startDate: futureDate },
				{ recipientId: 'future', startDate: futureDate },
			],
		});

		expect(result).toMatchObject({ success: true, data: { updatedCount: 1, skippedCount: 3 } });
		expect(mockBulkUpdateRecipientStartDates).toHaveBeenCalledWith(audit, [
			{ recipientId: 'future', programId: 'prog-1', ...notStopped, from: null, to: futureDate },
		]);
	});

	test('passes the checked suspension to the write, which refuses a recipient suspended since', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([{ ...makeRecipient({ id: 'rec-1' }), suspendedAt: futureDate }]);

		await bulkUpdateRecipientStartDates(userSession, { updates: [{ recipientId: 'rec-1', startDate: futureDate }] });

		expect(mockBulkUpdateRecipientStartDates).toHaveBeenCalledWith(audit, [
			expect.objectContaining({ recipientId: 'rec-1', suspendedAt: futureDate, interruptedAt: null }),
		]);
	});

	test('undoes a start date that made the recipient active', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([makeRecipient({ id: 'rec-1', startDate: pastDate })]);

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [{ recipientId: 'rec-1', startDate: null, replaces: pastDate }],
		});

		expect(result.success).toBe(true);
		expect(mockBulkUpdateRecipientStartDates).toHaveBeenCalledWith(audit, [
			{ recipientId: 'rec-1', programId: 'prog-1', ...notStopped, from: pastDate, to: null },
		]);
	});

	test('refuses to undo values that were changed in the meantime', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([
			makeRecipient({ id: 'rec-1', startDate: futureDate, gender: Gender.other }),
		]);

		const startDateResult = await bulkUpdateRecipientStartDates(userSession, {
			updates: [{ recipientId: 'rec-1', startDate: null, replaces: pastDate }],
		});
		const genderResult = await bulkUpdateRecipientGenders(userSession, {
			updates: [{ recipientId: 'rec-1', gender: null, replaces: Gender.female }],
		});

		expect(startDateResult.success).toBe(false);
		expect(genderResult.success).toBe(false);
		expect(mockBulkUpdateRecipientStartDates).not.toHaveBeenCalled();
		expect(mockBulkUpdateRecipientGenders).not.toHaveBeenCalled();
	});

	test('leaves out recipients that already have the value', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([
			makeRecipient({ id: 'rec-1', startDate: futureDate, gender: Gender.female }),
			makeRecipient({ id: 'rec-2' }),
		]);

		const genderResult = await bulkUpdateRecipientGenders(userSession, {
			updates: [
				{ recipientId: 'rec-1', gender: Gender.female },
				{ recipientId: 'rec-2', gender: Gender.female },
			],
		});
		const startDateResult = await bulkUpdateRecipientStartDates(userSession, {
			updates: [{ recipientId: 'rec-1', startDate: futureDate }],
		});

		expect(genderResult).toMatchObject({ success: true, data: { updatedCount: 1 } });
		expect(mockBulkUpdateRecipientGenders).toHaveBeenCalledWith(audit, [
			{ recipientId: 'rec-2', programId: 'prog-1', from: null, to: Gender.female },
		]);
		expect(startDateResult.success).toBe(false);
		expect(mockBulkUpdateRecipientStartDates).not.toHaveBeenCalled();
	});

	test('updates genders for authorized operator recipients', async () => {
		mockGetAccessiblePrograms.mockResolvedValue(operatorAccess);
		mockFindRecipientsForBulkUpdate.mockResolvedValue([makeRecipient({ id: 'rec-1' })]);

		const result = await bulkUpdateRecipientGenders(userSession, {
			updates: [{ recipientId: 'rec-1', gender: Gender.female }],
		});

		expect(result).toEqual({
			success: true,
			data: {
				updatedCount: 1,
				skippedCount: 0,
				undoUpdates: [{ recipientId: 'rec-1', gender: null, replaces: Gender.female }],
			},
		});
		expect(mockBulkUpdateRecipientGenders).toHaveBeenCalledWith(audit, [
			{ recipientId: 'rec-1', programId: 'prog-1', from: null, to: Gender.female },
		]);
	});
});
