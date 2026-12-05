import { Gender, ProgramPermission, UserRole } from '@/generated/prisma/enums';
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

describe('recipient bulk updates', () => {
	beforeEach(() => {
		jest.clearAllMocks();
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
		mockFindRecipientsForBulkUpdate.mockResolvedValue([{ id: 'rec-1', programId: 'prog-1', contactId: 'c-1' }]);

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [{ recipientId: 'rec-1', startDate: new Date('2026-11-15T12:00:00.000Z') }],
		});

		expect(result).toEqual({ success: false, error: 'Permission denied', status: undefined });
		expect(mockBulkUpdateRecipientStartDates).not.toHaveBeenCalled();
	});

	test('updates start dates for authorized operator recipients', async () => {
		const startDate = new Date('2026-11-15T12:00:00.000Z');
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'prog-1', permission: ProgramPermission.operator }],
		});
		mockFindRecipientsForBulkUpdate.mockResolvedValue([
			{ id: 'rec-1', programId: 'prog-1', contactId: 'c-1' },
			{ id: 'rec-2', programId: 'prog-1', contactId: 'c-2' },
		]);
		mockBulkUpdateRecipientStartDates.mockResolvedValue({ updatedCount: 2 });

		const result = await bulkUpdateRecipientStartDates(userSession, {
			updates: [
				{ recipientId: 'rec-1', startDate },
				{ recipientId: 'rec-2', startDate },
			],
		});

		expect(result).toEqual({ success: true, data: { updatedCount: 2 } });
		expect(mockBulkUpdateRecipientStartDates).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'user-1', name: 'Ops User' }, source: 'portal' },
			[
				{ recipientId: 'rec-1', startDate },
				{ recipientId: 'rec-2', startDate },
			],
		);
	});

	test('updates genders for authorized operator recipients', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'prog-1', permission: ProgramPermission.operator }],
		});
		mockFindRecipientsForBulkUpdate.mockResolvedValue([{ id: 'rec-1', programId: 'prog-1', contactId: 'c-1' }]);
		mockBulkUpdateRecipientGenders.mockResolvedValue({ updatedCount: 1 });

		const result = await bulkUpdateRecipientGenders(userSession, {
			updates: [{ recipientId: 'rec-1', gender: Gender.female }],
		});

		expect(result).toEqual({ success: true, data: { updatedCount: 1 } });
		expect(mockBulkUpdateRecipientGenders).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'user-1', name: 'Ops User' }, source: 'portal' },
			[{ recipientId: 'rec-1', contactId: 'c-1', gender: Gender.female }],
		);
	});
});
