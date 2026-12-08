import { ContributorReferralSource, ProgramPermission, UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';

const mockFindContributorByEmail = jest.fn();
const mockCreateContributorFromEmailAndName = jest.fn();
const mockFindContributorByEmailOrFirebaseAuthUserId = jest.fn();
const mockFindFirebaseUserByEmail = jest.fn();
const mockCreateFirebaseUserByEmail = jest.fn();

const mockFindContributorPaymentReferenceByEmail = jest.fn();
const mockFindContributorPaymentReferenceById = jest.fn();
const mockFindContributorByPaymentReferenceId = jest.fn();
const mockFindContributorForSelfUpdate = jest.fn();
const mockUpdateContributorSelf = jest.fn();
const mockUpdateContributor = jest.fn();
const mockFindContributorForPortalUpdate = jest.fn();
const mockFindContributorProgramIds = jest.fn();
const mockFindContactByEmail = jest.fn();
const mockFindContributorTableSource = jest.fn();
const mockFindContributorCountryFilterSource = jest.fn();
const mockGroupContributionSumsByContributorId = jest.fn();
const mockUpdateFirebaseUserByUid = jest.fn();
const mockGetAccessiblePrograms = jest.fn();

jest.mock('./contributor.repository.write', () => ({
	createContributorFromEmailAndName: mockCreateContributorFromEmailAndName,
	updateContributorSelf: mockUpdateContributorSelf,
	updateContributor: mockUpdateContributor,
}));

jest.mock('./contributor.repository.read', () => ({
	findContributorByEmail: mockFindContributorByEmail,
	findContributorByEmailOrFirebaseAuthUserId: mockFindContributorByEmailOrFirebaseAuthUserId,
	findContributorPaymentReferenceByEmail: mockFindContributorPaymentReferenceByEmail,
	findContributorPaymentReferenceById: mockFindContributorPaymentReferenceById,
	findContributorByPaymentReferenceId: mockFindContributorByPaymentReferenceId,
	findContributorForSelfUpdate: mockFindContributorForSelfUpdate,
	findContributorForPortalUpdate: mockFindContributorForPortalUpdate,
	findContributorProgramIds: mockFindContributorProgramIds,
	findContactByEmail: mockFindContactByEmail,
	findContributorTableSource: mockFindContributorTableSource,
	findContributorCountryFilterSource: mockFindContributorCountryFilterSource,
	groupContributionSumsByContributorId: mockGroupContributionSumsByContributorId,
}));

jest.mock('@/modules/auth/auth.service', () => ({
	findFirebaseUserByEmail: mockFindFirebaseUserByEmail,
	createFirebaseUserByEmail: mockCreateFirebaseUserByEmail,
	updateFirebaseUserByUid: mockUpdateFirebaseUserByUid,
}));

const mockIsAdmin = jest.fn();
jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));
jest.mock('@/modules/newsletter/newsletter.service', () => ({
	subscribeToNewsletter: jest.fn().mockResolvedValue({ success: true, data: undefined }),
	toNewsletterLanguage: (language: string) => language,
}));

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

import {
	getOrCreateContributorFromEmailAndName,
	getOrCreateReferenceIdByEmail,
	getOwnedPaymentReferenceId,
	getPaginatedContributorTableView,
	updateContributor,
} from './contributor.service';

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const audit = { actor: { type: 'system' as const, id: 'qr-bill' }, source: 'system' as const };

const accountData = {
	email: 'ada@example.com',
	firstName: 'Ada',
	lastName: 'Lovelace',
};

describe('getOrCreateContributorFromEmailAndName', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('returns the existing contributor without creating a new one', async () => {
		const existing = {
			id: 'contributor-1',
			contact: { email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
		};
		mockFindContributorByEmail.mockResolvedValue(existing);

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(expectSuccess(result)).toEqual({ contributor: existing, isNewContributor: false });
		expect(mockFindFirebaseUserByEmail).not.toHaveBeenCalled();
		expect(mockCreateContributorFromEmailAndName).not.toHaveBeenCalled();
	});

	test('creates Firebase user and contributor when no email match exists', async () => {
		mockFindContributorByEmail.mockResolvedValue(null);
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: null });
		mockCreateFirebaseUserByEmail.mockResolvedValue({ success: true, data: { uid: 'firebase-uid-1' } });
		const created = {
			id: 'contributor-2',
			contact: { email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
		};
		mockCreateContributorFromEmailAndName.mockResolvedValue(created);

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(expectSuccess(result)).toEqual({ contributor: created, isNewContributor: true });
		expect(mockCreateFirebaseUserByEmail).toHaveBeenCalledWith({
			email: 'ada@example.com',
			displayName: 'Ada Lovelace',
		});
		expect(mockCreateContributorFromEmailAndName).toHaveBeenCalledWith(audit, accountData, 'firebase-uid-1');
	});

	test('fails when Firebase user creation fails', async () => {
		mockFindContributorByEmail.mockResolvedValue(null);
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: null });
		mockCreateFirebaseUserByEmail.mockResolvedValue({ success: false, error: 'firebase-down' });

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error).toBe('Could not create contributor authentication user');
		}
		expect(mockCreateContributorFromEmailAndName).not.toHaveBeenCalled();
	});

	test('returns concurrent contributor when create hits email unique constraint', async () => {
		const concurrent = {
			id: 'contributor-3',
			contact: { email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
		};
		mockFindContributorByEmail.mockResolvedValue(null);
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: null });
		mockCreateFirebaseUserByEmail.mockResolvedValue({ success: true, data: { uid: 'firebase-uid-1' } });
		mockCreateContributorFromEmailAndName.mockRejectedValue({
			code: 'P2002',
			meta: { target: ['email'] },
		});
		mockFindContributorByEmailOrFirebaseAuthUserId.mockResolvedValue(concurrent);

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(expectSuccess(result)).toEqual({ contributor: concurrent, isNewContributor: false });
		expect(mockFindContributorByEmailOrFirebaseAuthUserId).toHaveBeenCalledWith('ada@example.com', 'firebase-uid-1');
	});

	test('returns concurrent contributor when create hits firebaseAuthUserId unique constraint', async () => {
		const concurrent = {
			id: 'contributor-4',
			contact: { email: 'ada@example.com', firstName: 'Ada', lastName: 'Lovelace' },
		};
		mockFindContributorByEmail.mockResolvedValue(null);
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: null });
		mockCreateFirebaseUserByEmail.mockResolvedValue({ success: true, data: { uid: 'firebase-uid-1' } });
		mockCreateContributorFromEmailAndName.mockRejectedValue({
			code: 'P2002',
			meta: { target: ['firebaseAuthUserId'] },
		});
		mockFindContributorByEmailOrFirebaseAuthUserId.mockResolvedValue(concurrent);

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(expectSuccess(result)).toEqual({ contributor: concurrent, isNewContributor: false });
		expect(mockFindContributorByEmailOrFirebaseAuthUserId).toHaveBeenCalledWith('ada@example.com', 'firebase-uid-1');
	});

	test('fails for unrelated create errors', async () => {
		mockFindContributorByEmail.mockResolvedValue(null);
		mockFindFirebaseUserByEmail.mockResolvedValue({ success: true, data: null });
		mockCreateFirebaseUserByEmail.mockResolvedValue({ success: true, data: { uid: 'firebase-uid-1' } });
		mockCreateContributorFromEmailAndName.mockRejectedValue(new Error('db-down'));

		const result = await getOrCreateContributorFromEmailAndName(audit, accountData);

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error).toContain('Could not get or create contributor from email');
		}
	});
});

describe('getOrCreateReferenceIdByEmail', () => {
	const previousFixedTime = process.env.NEXT_PUBLIC_FIXED_TIME;

	beforeEach(() => {
		jest.clearAllMocks();
		mockFindContributorByPaymentReferenceId.mockResolvedValue(null);
		process.env.NEXT_PUBLIC_FIXED_TIME = '2023-11-14T22:13:20.000Z';
	});

	afterEach(() => {
		if (previousFixedTime === undefined) {
			delete process.env.NEXT_PUBLIC_FIXED_TIME;
		} else {
			process.env.NEXT_PUBLIC_FIXED_TIME = previousFixedTime;
		}
	});

	test('returns the payment reference of an existing account so the payment is credited to it', async () => {
		mockFindContributorPaymentReferenceByEmail.mockResolvedValue({
			id: 'contributor-1',
			paymentReferenceId: '1735689600000',
			contact: { email: 'donor@example.com' },
		});

		const result = await getOrCreateReferenceIdByEmail(audit, 'donor@example.com');

		expect(result).toEqual({ success: true, data: '1735689600000', status: undefined });
		expect(mockUpdateContributorSelf).not.toHaveBeenCalled();
	});

	test('returns the signed-in contributor payment reference when the email matches', async () => {
		mockFindContributorPaymentReferenceById.mockResolvedValue({
			id: 'contributor-1',
			paymentReferenceId: '1735689600000',
			contact: { email: 'Donor@Example.com' },
		});

		const result = await getOwnedPaymentReferenceId(audit, 'contributor-1', 'donor@example.com');

		expect(result).toEqual({ success: true, data: '1735689600000', status: undefined });
	});

	test('does not return a payment reference for a different email', async () => {
		mockFindContributorPaymentReferenceById.mockResolvedValue({
			id: 'contributor-1',
			paymentReferenceId: '1735689600000',
			contact: { email: 'owner@example.com' },
		});

		const result = await getOwnedPaymentReferenceId(audit, 'contributor-1', 'other@example.com');

		expect(result).toEqual({ success: true, data: null, status: undefined });
	});

	test('mints a payment reference for the signed-in contributor when one is missing', async () => {
		mockFindContributorPaymentReferenceById.mockResolvedValue({
			id: 'contributor-1',
			paymentReferenceId: null,
			contact: { email: 'donor@example.com' },
		});
		mockFindContributorForSelfUpdate.mockResolvedValue({
			account: { firebaseAuthUserId: 'firebase-1' },
			contact: { id: 'contact-1', email: 'donor@example.com', address: null },
		});
		mockUpdateContributorSelf.mockResolvedValue({ id: 'contributor-1' });

		const result = await getOwnedPaymentReferenceId(audit, 'contributor-1', 'donor@example.com');

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}
		expect(result.data).toBe(String(new Date('2023-11-14T22:13:20.000Z').getTime()));
		expect(mockUpdateContributorSelf).toHaveBeenCalledWith(
			audit,
			'contributor-1',
			expect.objectContaining({ paymentReferenceId: result.data }),
			'contact-1',
			undefined,
		);
	});

	test('skips a payment reference that already belongs to another donor', async () => {
		mockFindContributorPaymentReferenceByEmail.mockResolvedValue(null);
		mockFindContributorByPaymentReferenceId.mockImplementation((referenceId: string) =>
			Promise.resolve(
				referenceId === String(new Date('2023-11-14T22:13:20.000Z').getTime()) ? { id: 'contributor-existing' } : null,
			),
		);

		const result = await getOrCreateReferenceIdByEmail(audit, 'new@example.com');

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}
		expect(result.data).toBe(String(new Date('2023-11-14T22:13:20.000Z').getTime() + 1));
	});

	test('mints a new reference for an unused email', async () => {
		mockFindContributorPaymentReferenceByEmail.mockResolvedValue(null);

		const result = await getOrCreateReferenceIdByEmail(audit, 'new@example.com');

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}
		expect(result.data).toBe(String(new Date('2023-11-14T22:13:20.000Z').getTime()));
	});
});

const operator: UserSession = {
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
};

describe('portal contributor management', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.operator }],
		});
	});

	const existingContributor = (account: { user: { id: string } | null; localPartner: { id: string } | null }) => ({
		id: 'contributor-1',
		account: { firebaseAuthUserId: 'firebase-1', ...account },
		contact: {
			id: 'contact-1',
			firstName: 'Ada',
			lastName: 'Lovelace',
			email: 'ada@example.com',
			phone: null,
			address: null,
		},
	});

	const updateInput = (email: string) => ({
		id: 'contributor-1',
		referral: ContributorReferralSource.other,
		paymentReferenceId: null,
		contact: {
			firstName: 'Ada',
			lastName: 'Lovelace',
			callingName: null,
			email,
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
	});

	test('does not change the login email of an account shared with a staff user', async () => {
		mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });
		mockFindContributorForPortalUpdate.mockResolvedValue(
			existingContributor({ user: { id: 'user-2' }, localPartner: null }),
		);
		mockFindContributorProgramIds.mockResolvedValue([]);
		mockFindContactByEmail.mockResolvedValue(null);

		const result = await updateContributor(operator, updateInput('attacker@example.com'));

		expect(result).toEqual({ success: false, error: 'This login email can only be changed by an admin.' });
		expect(mockUpdateFirebaseUserByUid).not.toHaveBeenCalled();
		expect(mockUpdateContributor).not.toHaveBeenCalled();
	});

	test('lets an admin change the login email of an account shared with a staff user', async () => {
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
		mockFindContributorForPortalUpdate.mockResolvedValue(
			existingContributor({ user: { id: 'user-2' }, localPartner: null }),
		);
		mockFindContributorProgramIds.mockResolvedValue([]);
		mockFindContactByEmail.mockResolvedValue(null);
		mockUpdateFirebaseUserByUid.mockResolvedValue({ success: true, data: {} });
		mockUpdateContributor.mockResolvedValue({ id: 'contributor-1' });

		expectSuccess(await updateContributor(operator, updateInput('ada.new@example.com')));
	});

	test('changes the login email of a contributor-only account', async () => {
		mockFindContributorForPortalUpdate.mockResolvedValue(existingContributor({ user: null, localPartner: null }));
		mockFindContributorProgramIds.mockResolvedValue([]);
		mockFindContactByEmail.mockResolvedValue(null);
		mockUpdateFirebaseUserByUid.mockResolvedValue({ success: true, data: {} });
		mockUpdateContributor.mockResolvedValue({ id: 'contributor-1' });

		expectSuccess(await updateContributor(operator, updateInput('ada.new@example.com')));
		expect(mockUpdateFirebaseUserByUid).toHaveBeenCalledWith('firebase-1', {
			email: 'ada.new@example.com',
			displayName: 'Ada Lovelace',
		});
	});

	test('sums contributions only from programs the operator can access', async () => {
		mockFindContributorTableSource.mockResolvedValue({
			contributors: [
				{
					id: 'contributor-1',
					contact: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', address: null },
					account: { firebaseAuthUserId: 'firebase-1' },
					createdAt: new Date('2026-01-01T00:00:00.000Z'),
				},
			],
			totalCount: 1,
		});
		mockFindContributorCountryFilterSource.mockResolvedValue([]);
		mockGroupContributionSumsByContributorId.mockResolvedValue([
			{ contributorId: 'contributor-1', _sum: { amountChf: 120 } },
		]);

		const view = expectSuccess(
			await getPaginatedContributorTableView('user-1', {
				page: 1,
				pageSize: 10,
				search: '',
				sortBy: 'totalContributedChf',
			}),
		);

		expect(view.tableRows.map(({ id, totalContributedChf }) => ({ id, totalContributedChf }))).toEqual([
			{ id: 'contributor-1', totalContributedChf: 120 },
		]);
		expect(mockGroupContributionSumsByContributorId).toHaveBeenCalledWith(['contributor-1'], ['program-1']);
	});
});
