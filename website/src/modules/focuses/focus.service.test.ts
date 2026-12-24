import { UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';
import type { PublicFocusStatsBySlugMap } from './focus.types';

const mockIsAdmin = jest.fn();
const mockFindFocusById = jest.fn();
const mockFindFocusTableSource = jest.fn();
const mockGroupRecipientCounts = jest.fn();
const mockFindFocusOptions = jest.fn();
const mockFindFocusStatsBySlugs = jest.fn();
const mockCountRecipientsInProgramsForPartners = jest.fn();
const mockCountCandidatesForLocalPartners = jest.fn();
const mockFindFocusByName = jest.fn();
const mockFindFocusBySlug = jest.fn();
const mockCreateFocus = jest.fn();
const mockUpdateFocus = jest.fn();
const mockFindFocusForDeletion = jest.fn();
const mockDeleteFocus = jest.fn();

jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));

jest.mock('@/modules/recipients/recipient.service', () => ({
	countRecipientsForProgramsAndLocalPartners: mockCountRecipientsInProgramsForPartners,
	countCandidatesForLocalPartners: mockCountCandidatesForLocalPartners,
}));

jest.mock('./focus.repository.read', () => ({
	findFocusById: mockFindFocusById,
	findFocusTableSource: mockFindFocusTableSource,
	groupRecipientCountsByLocalPartnerAndProgram: mockGroupRecipientCounts,
	findFocusOptions: mockFindFocusOptions,
	findFocusStatsBySlugs: mockFindFocusStatsBySlugs,
	findFocusByName: mockFindFocusByName,
	findFocusBySlug: mockFindFocusBySlug,
	findFocusForDeletion: mockFindFocusForDeletion,
}));

jest.mock('./focus.repository.write', () => ({
	createFocus: mockCreateFocus,
	updateFocus: mockUpdateFocus,
	deleteFocus: mockDeleteFocus,
}));

import { deleteFocus, getPaginatedFocusTableView, getPublicFocusStatsBySlugs } from './focus.service';

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

describe('focus service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
	});

	test('requires admin access for the focus table', async () => {
		mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

		const result = await getPaginatedFocusTableView('user-1', {
			page: 1,
			pageSize: 10,
			search: '',
		});

		expect(result).toEqual({
			success: false,
			error: 'Permission denied',
			status: undefined,
		});
		expect(mockFindFocusTableSource).not.toHaveBeenCalled();
	});

	describe('focus table counts', () => {
		const createdAt = new Date('2026-01-01');

		beforeEach(() => {
			mockFindFocusTableSource.mockResolvedValue({
				focuses: [
					{
						id: 'health',
						name: 'Health',
						createdAt,
						programs: [{ programId: 'program-1' }],
						localPartners: [{ localPartnerId: 'partner-1' }, { localPartnerId: 'partner-2' }],
					},
					{ id: 'climate', name: 'Climate', createdAt, programs: [], localPartners: [] },
					{
						id: 'poverty',
						name: 'Poverty',
						createdAt,
						programs: [{ programId: 'program-1' }, { programId: 'program-2' }],
						localPartners: [{ localPartnerId: 'partner-1' }],
					},
				],
				totalCount: 3,
			});
			mockGroupRecipientCounts.mockResolvedValue([
				{ localPartnerId: 'partner-1', programId: 'program-1', _count: { _all: 4 } },
				{ localPartnerId: 'partner-1', programId: 'program-2', _count: { _all: 5 } },
				{ localPartnerId: 'partner-1', programId: null, _count: { _all: 1 } },
				{ localPartnerId: 'partner-2', programId: null, _count: { _all: 2 } },
			]);
		});

		test('counts programs, local partners, recipients and candidates per focus', async () => {
			const data = expectSuccess(await getPaginatedFocusTableView('user-1', { page: 1, pageSize: 10, search: '' }));

			expect(mockGroupRecipientCounts).toHaveBeenCalledWith(['partner-1', 'partner-2']);
			expect(data.tableRows).toEqual([
				{
					id: 'health',
					name: 'Health',
					createdAt,
					programsCount: 1,
					localPartnersCount: 2,
					recipientsCount: 4,
					candidatesCount: 3,
				},
				{
					id: 'climate',
					name: 'Climate',
					createdAt,
					programsCount: 0,
					localPartnersCount: 0,
					recipientsCount: 0,
					candidatesCount: 0,
				},
				{
					id: 'poverty',
					name: 'Poverty',
					createdAt,
					programsCount: 2,
					localPartnersCount: 1,
					recipientsCount: 9,
					candidatesCount: 1,
				},
			]);
		});

		test.each([
			['programsCount', ['poverty', 'health', 'climate']],
			['localPartnersCount', ['health', 'poverty', 'climate']],
			['recipientsCount', ['poverty', 'health', 'climate']],
			['candidatesCount', ['health', 'poverty', 'climate']],
		])('sorts by %s across all pages', async (sortBy, expectedIds) => {
			const query = { pageSize: 2, search: '', sortBy, sortDirection: 'desc' as const };
			const firstPage = expectSuccess(await getPaginatedFocusTableView('user-1', { ...query, page: 1 }));
			const secondPage = expectSuccess(await getPaginatedFocusTableView('user-1', { ...query, page: 2 }));

			expect([...firstPage.tableRows, ...secondPage.tableRows].map(({ id }) => id)).toEqual(expectedIds);
			expect(firstPage.tableRows).toHaveLength(2);
			expect(firstPage.totalCount).toBe(3);
			expect(mockFindFocusTableSource).toHaveBeenNthCalledWith(1, { ...query, page: 1 }, false);
			expect(mockFindFocusTableSource).toHaveBeenNthCalledWith(2, { ...query, page: 2 }, false);
		});
	});

	test('returns slug-keyed public stats with deduplicated IDs', async () => {
		mockFindFocusStatsBySlugs.mockResolvedValue([
			{
				id: 'focus-health',
				slug: 'health',
				_count: { programs: 3 },
				programs: [
					{ programId: 'program-1', program: { country: { isoCode: 'KE' } } },
					{ programId: 'program-1', program: { country: { isoCode: 'KE' } } },
					{ programId: 'program-2', program: { country: { isoCode: 'SL' } } },
				],
				localPartners: [{ localPartnerId: 'partner-1' }, { localPartnerId: 'partner-2' }],
			},
		]);
		mockCountRecipientsInProgramsForPartners.mockResolvedValue({ success: true, data: 7 });
		mockCountCandidatesForLocalPartners.mockResolvedValue({ success: true, data: 3 });

		const data = expectSuccess<PublicFocusStatsBySlugMap>(
			await getPublicFocusStatsBySlugs(['health', ' health ', '', 'missing']),
		);

		expect(mockFindFocusStatsBySlugs).toHaveBeenCalledWith(['health', 'missing']);
		expect(mockCountRecipientsInProgramsForPartners).toHaveBeenCalledWith(
			['program-1', 'program-2'],
			['partner-1', 'partner-2'],
		);
		expect(data).toEqual({
			health: {
				programsCount: 3,
				recipientsInProgramsCount: 7,
				candidatesCount: 3,
				countryIsoCodes: ['KE', 'SL'],
			},
		});
	});
});

describe('focus write attribution', () => {
	const admin: UserSession = {
		type: 'user',
		id: 'admin-1',
		gender: null,
		email: null,
		firstName: 'Max',
		lastName: 'Admin',
		language: null,
		street: null,
		number: null,
		city: null,
		zip: null,
		country: null,
		role: UserRole.admin,
		activeOrganization: null,
		organizations: [],
		programs: [],
		hasAnyOperatorProgramAccess: false,
	};

	test('attributes deletes to the admin', async () => {
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
		mockFindFocusForDeletion.mockResolvedValue({ id: 'entity-1', _count: { localPartners: 0, programs: 0 } });
		mockDeleteFocus.mockResolvedValue({ id: 'entity-1' });

		await deleteFocus(admin, 'entity-1');

		expect(mockDeleteFocus).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'admin-1', name: 'Max Admin' }, source: 'portal' },
			'entity-1',
		);
	});
});
