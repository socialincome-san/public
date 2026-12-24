import { UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';

const mockFindPublicLocalPartnersByProgramId = jest.fn();
const mockIsAdmin = jest.fn();
const mockFindLocalPartnerTableSource = jest.fn();
const mockFindLocalPartnersBySlugs = jest.fn();
const mockFindLocalPartnerOptions = jest.fn();
const mockFindLocalPartnerIds = jest.fn();
const mockGroupRecipientCountsByLocalPartner = jest.fn();
const mockFindLocalPartnerIdsInRunningPrograms = jest.fn();
const mockFindLocalPartnerForUpdate = jest.fn();
const mockFindNoConflict = jest.fn().mockResolvedValue(null);
const mockFindFirebaseUserByEmail = jest.fn();
const mockCreateFirebaseUserByEmail = jest.fn();
const mockUpdateFirebaseUserByUid = jest.fn();
const mockCreateLocalPartner = jest.fn();
const mockUpdateLocalPartner = jest.fn();
const mockIsSurveyLoginEmail = jest.fn();

jest.mock('@/modules/surveys/survey-login.service', () => ({
	isSurveyLoginEmail: mockIsSurveyLoginEmail,
}));

jest.mock('@/modules/auth/auth.service', () => ({
	findFirebaseUserByEmail: mockFindFirebaseUserByEmail,
	createFirebaseUserByEmail: mockCreateFirebaseUserByEmail,
	updateFirebaseUserByUid: mockUpdateFirebaseUserByUid,
}));

jest.mock('./local-partner.repository.write', () => ({
	createLocalPartner: mockCreateLocalPartner,
	updateLocalPartner: mockUpdateLocalPartner,
}));

jest.mock('./local-partner.repository.read', () => ({
	findPublicLocalPartnersByProgramId: mockFindPublicLocalPartnersByProgramId,
	findLocalPartnerTableSource: mockFindLocalPartnerTableSource,
	findLocalPartnersBySlugs: mockFindLocalPartnersBySlugs,
	findLocalPartnerOptions: mockFindLocalPartnerOptions,
	findLocalPartnerIds: mockFindLocalPartnerIds,
	groupRecipientCountsByLocalPartner: mockGroupRecipientCountsByLocalPartner,
	findLocalPartnerIdsInRunningPrograms: mockFindLocalPartnerIdsInRunningPrograms,
	findLocalPartnerForUpdate: mockFindLocalPartnerForUpdate,
	findLocalPartnerByName: mockFindNoConflict,
	findLocalPartnerBySlug: mockFindNoConflict,
	findContactByEmail: mockFindNoConflict,
	findPhoneByNumber: mockFindNoConflict,
}));

jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));

import {
	createLocalPartner,
	getCandidatesByLocalPartnerSlug,
	getPaginatedLocalPartnerTableView,
	getPublicLocalPartnersByProgramId,
	updateLocalPartner,
} from './local-partner.service';
import type { LocalPartnerSession, PublicProgramLocalPartner } from './local-partner.types';

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

describe('local partner service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
	});

	test('passes the focus filter to the local partner repository', async () => {
		const query = { page: 1, pageSize: 10, search: '', focusId: 'focus-1' };
		mockFindLocalPartnerTableSource.mockResolvedValue({ partners: [], totalCount: 0, assignedRecipientGroups: [] });

		await getPaginatedLocalPartnerTableView('admin-1', query);

		expect(mockFindLocalPartnerTableSource).toHaveBeenCalledWith(query, true);
	});

	test.each([
		['recipientsCount', ['beta', 'alpha', 'gamma']],
		['candidatesCount', ['gamma', 'alpha', 'beta']],
		['focuses', ['gamma', 'beta', 'alpha']],
	])('sorts by %s across all pages', async (sortBy, expectedIds) => {
		const partner = (id: string, recipients: number, focus: string) => ({
			id,
			name: id,
			createdAt: new Date('2026-01-01'),
			contact: null,
			account: { firebaseAuthUserId: id },
			focuses: [{ focus: { name: focus } }],
			_count: { recipients },
		});
		mockFindLocalPartnerTableSource.mockResolvedValue({
			partners: [partner('alpha', 3, 'Climate'), partner('beta', 5, 'Health'), partner('gamma', 9, 'Poverty')],
			totalCount: 3,
			assignedRecipientGroups: [
				{ localPartnerId: 'alpha', _count: { _all: 2 } },
				{ localPartnerId: 'beta', _count: { _all: 5 } },
			],
		});
		const query = { pageSize: 2, search: '', sortBy, sortDirection: 'desc' as const };
		const firstPage = expectSuccess(await getPaginatedLocalPartnerTableView('admin-1', { ...query, page: 1 }));
		const secondPage = expectSuccess(await getPaginatedLocalPartnerTableView('admin-1', { ...query, page: 2 }));

		expect(mockFindLocalPartnerTableSource).toHaveBeenCalledWith({ ...query, page: 1 }, false);
		expect(firstPage.tableRows).toHaveLength(2);
		expect([...firstPage.tableRows, ...secondPage.tableRows].map(({ id }) => id)).toEqual(expectedIds);
	});

	test('returns every local partner with recipients in the program', async () => {
		const localPartners: PublicProgramLocalPartner[] = [
			{ id: 'partner-1', name: 'Aurora Foundation', slug: 'aurora-foundation' },
			{ id: 'partner-2', name: 'SLAES', slug: 'slaes' },
		];
		mockFindPublicLocalPartnersByProgramId.mockResolvedValue(localPartners);

		expect(expectSuccess(await getPublicLocalPartnersByProgramId(' program-1 '))).toEqual(localPartners);
		expect(mockFindPublicLocalPartnersByProgramId).toHaveBeenCalledWith('program-1');
	});

	test('rejects a blank program id without querying the repository', async () => {
		await expect(getPublicLocalPartnersByProgramId('   ')).resolves.toEqual({
			success: false,
			error: 'Missing program id',
			status: undefined,
		});
		expect(mockFindPublicLocalPartnersByProgramId).not.toHaveBeenCalled();
	});

	describe('getCandidatesByLocalPartnerSlug', () => {
		const mockPartnerCandidates = (partners: { id: string; slug: string; candidates: number }[]) => {
			mockFindLocalPartnersBySlugs.mockResolvedValue(partners.map(({ id, slug }) => ({ id, slug })));
			mockFindLocalPartnerOptions.mockResolvedValue(partners.map(({ id }) => ({ id, name: id })));
			mockFindLocalPartnerIds.mockResolvedValue(partners.map(({ id }) => ({ id })));
			mockFindLocalPartnerIdsInRunningPrograms.mockResolvedValue([]);
			mockGroupRecipientCountsByLocalPartner.mockImplementation((_ids: string[], assigned: boolean) =>
				Promise.resolve(
					assigned
						? []
						: partners
								.filter(({ candidates }) => candidates > 0)
								.map(({ id, candidates }) => ({
									localPartnerId: id,
									_count: { _all: candidates },
								})),
				),
			);
		};

		test('returns the partner candidates when the partner has some', async () => {
			mockPartnerCandidates([
				{ id: 'partner-1', slug: 'aurora', candidates: 4 },
				{ id: 'partner-2', slug: 'slaes', candidates: 10 },
			]);

			expect(expectSuccess(await getCandidatesByLocalPartnerSlug(' aurora '))).toEqual({ count: 4, isPartnerScoped: true });
			expect(mockFindLocalPartnersBySlugs).toHaveBeenCalledWith(['aurora']);
		});

		test('falls back to the candidates of all partners when the partner has none', async () => {
			mockPartnerCandidates([
				{ id: 'partner-1', slug: 'aurora', candidates: 0 },
				{ id: 'partner-2', slug: 'slaes', candidates: 10 },
			]);

			expect(expectSuccess(await getCandidatesByLocalPartnerSlug('aurora'))).toEqual({ count: 10, isPartnerScoped: false });
		});

		test('skips the partner lookup for a blank slug', async () => {
			mockPartnerCandidates([{ id: 'partner-2', slug: 'slaes', candidates: 10 }]);

			expect(expectSuccess(await getCandidatesByLocalPartnerSlug('   '))).toEqual({ count: 10, isPartnerScoped: false });
			expect(mockFindLocalPartnersBySlugs).not.toHaveBeenCalled();
		});

		test('fails when the database throws', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockFindLocalPartnersBySlugs.mockRejectedValue(new Error('db down'));

			await expect(getCandidatesByLocalPartnerSlug('aurora')).resolves.toMatchObject({ success: false });
		});
	});
});

describe('local partner provisioning and self-service', () => {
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
	const partnerSession: LocalPartnerSession = {
		type: 'local-partner',
		id: 'partner-1',
		name: 'Aurora Foundation',
		focuses: ['focus-1'],
		gender: null,
		email: 'partner@example.org',
		firstName: 'Ada',
		lastName: 'Lovelace',
		language: null,
		street: null,
		number: null,
		city: null,
		zip: null,
		country: null,
	};
	const input = {
		name: 'Aurora Foundation',
		slug: 'aurora-foundation',
		focuses: ['focus-1', 'focus-2'],
		contact: {
			firstName: 'Ada',
			lastName: 'Lovelace',
			callingName: null,
			email: 'other@example.org',
			gender: null,
			language: null,
			dateOfBirth: null,
			profession: null,
			hasWhatsApp: false,
			street: null,
			number: null,
			city: null,
			zip: null,
			country: null,
		},
	};
	const partnerRecord = {
		id: 'partner-1',
		name: 'Aurora Foundation',
		slug: 'aurora-foundation',
		focuses: [],
		contact: null,
	};

	beforeEach(() => {
		jest.clearAllMocks();
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
	});

	test('does not grant partner access to a survey login', async () => {
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: { uid: 'survey-uid' } });
		mockIsSurveyLoginEmail.mockResolvedValue({ success: true, data: true });

		const result = await createLocalPartner(admin, input);

		expect(result).toEqual({ success: false, error: 'This email is used for a survey login.' });
		expect(mockCreateLocalPartner).not.toHaveBeenCalled();
	});

	test('does not let a partner without an email set one', async () => {
		mockFindLocalPartnerForUpdate.mockResolvedValue({
			id: 'partner-1',
			name: 'Aurora Foundation',
			slug: 'aurora-foundation',
			account: { firebaseAuthUserId: 'firebase-1' },
			focuses: [],
			contact: { id: 'contact-1', firstName: 'Ada', lastName: 'Lovelace', email: null, phone: null, address: null },
		});

		const result = await updateLocalPartner(partnerSession, input);

		expect(result).toEqual({ success: false, error: 'Only an admin can set your email.' });
		expect(mockUpdateFirebaseUserByUid).not.toHaveBeenCalled();
		expect(mockUpdateLocalPartner).not.toHaveBeenCalled();
	});

	test('keeps admin-managed focuses and login email when a partner updates itself', async () => {
		mockFindLocalPartnerForUpdate.mockResolvedValue({
			id: 'partner-1',
			name: 'Aurora Foundation',
			slug: 'aurora-foundation',
			account: { firebaseAuthUserId: 'firebase-1' },
			focuses: [{ focusId: 'focus-1' }],
			contact: {
				id: 'contact-1',
				firstName: 'Ada',
				lastName: 'Lovelace',
				email: 'partner@example.org',
				phone: null,
				address: null,
			},
		});
		mockUpdateLocalPartner.mockResolvedValue(partnerRecord);

		expectSuccess(await updateLocalPartner(partnerSession, input));

		expect(mockUpdateFirebaseUserByUid).not.toHaveBeenCalled();
		expect(mockUpdateLocalPartner).toHaveBeenCalledWith(
			expect.anything(),
			'partner-1',
			{ ...input, focuses: ['focus-1'], contact: { ...input.contact, email: 'partner@example.org' } },
			expect.anything(),
		);
	});
});
