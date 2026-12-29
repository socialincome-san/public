import { ProgramPermission, UserRole } from '@/generated/prisma/enums';

const mockWriteRepository = {
	createRecipient: jest.fn(),
	updateRecipient: jest.fn(),
	updateRecipientSelf: jest.fn(),
	removeRecipientFromProgram: jest.fn(),
	deleteRecipient: jest.fn(),
};
const mockGetAccessiblePrograms = jest.fn();
const mockCreateFirebaseUser = jest.fn();
const mockDeleteFirebaseUser = jest.fn();
const mockRemoveOutstandingSurveysForInterruptedRecipient = jest.fn();

const programRemovalContext = {
	id: 'recipient-1',
	programId: 'program-1',
	flaggedForReview: false,
	_count: { payouts: 0 },
};

const updateContext = {
	programId: 'program-1',
	localPartnerId: 'partner-1',
	interruptedAt: null,
	contact: { id: 'contact-1', email: null, phone: null, address: null },
	paymentInformation: null,
};

jest.mock('./recipient.repository.write', () => mockWriteRepository);
jest.mock('./recipient.repository.read', () => ({
	findRecipientForUpdate: () => Promise.resolve(updateContext),
	findRecipientForSelfUpdate: () =>
		Promise.resolve({ contact: { firstName: 'Ada', lastName: 'Lovelace', phone: null }, paymentInformation: null }),
	findRecipientForProgramRemoval: () => Promise.resolve(programRemovalContext),
	findRecipientForDeletion: () =>
		Promise.resolve({
			id: 'recipient-1',
			contactId: 'contact-1',
			paymentInformationId: 'payment-1',
			programId: 'program-1',
			localPartnerId: 'partner-1',
			contact: { phoneId: null, addressId: null },
			paymentInformation: { phone: { id: 'phone-1', number: '+23270000001' } },
		}),
	findContactByEmail: () => Promise.resolve(null),
	findPhoneByNumber: () => Promise.resolve(null),
	findPaymentInformationByCode: () => Promise.resolve(null),
	countRecipientsForProgramsAndLocalPartners: () => Promise.resolve(1),
}));
jest.mock('@/modules/auth/auth.service', () => ({
	createFirebaseUserByPhoneNumber: mockCreateFirebaseUser,
	deleteFirebaseUserByPhoneNumberIfExists: mockDeleteFirebaseUser,
}));
jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));
jest.mock('@/modules/local-partners/local-partner.service', () => ({ getLocalPartnerOptions: jest.fn() }));
jest.mock('@/modules/programs/program-reference.service', () => ({ getProgramNameById: jest.fn() }));
jest.mock('@/modules/surveys/survey-interruption.service', () => ({
	removeOutstandingSurveysForInterruptedRecipient: mockRemoveOutstandingSurveysForInterruptedRecipient,
}));

import type { LocalPartnerSession } from '@/modules/local-partners/local-partner.types';
import type { UserSession } from '@/modules/users/user.types';
import type { UpdateRecipientInput } from './recipient.schemas';
import {
	createRecipient,
	deleteRecipient,
	importRecipientsCsv,
	removeRecipientFromProgram,
	updateRecipient,
	updateRecipientSelf,
} from './recipient.service';

const sessionDefaults = {
	gender: null,
	email: null,
	firstName: null,
	lastName: null,
	language: null,
	street: null,
	number: null,
	city: null,
	zip: null,
	country: null,
};

const operator: UserSession = {
	...sessionDefaults,
	type: 'user',
	id: 'user-1',
	role: UserRole.user,
	activeOrganization: null,
	organizations: [],
	programs: [],
	hasAnyOperatorProgramAccess: true,
};

const partner: LocalPartnerSession = {
	...sessionDefaults,
	type: 'local-partner',
	id: 'partner-1',
	name: 'Partner',
	focuses: [],
};

const portal = { actor: { type: 'user', id: 'user-1', name: null }, source: 'portal' };

const input: UpdateRecipientInput = {
	id: 'recipient-1',
	programId: 'program-1',
	localPartnerId: 'partner-1',
	startDate: null,
	suspendedAt: null,
	suspensionReason: null,
	interrupted: false,
	interruptionComment: null,
	successorName: null,
	termsAccepted: true,
	contact: {
		firstName: 'Ada',
		lastName: 'Lovelace',
		callingName: null,
		email: null,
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
	paymentInformation: { code: null },
};

describe('recipient write attribution', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.operator }],
		});
		mockCreateFirebaseUser.mockResolvedValue({ success: true, data: undefined });
		mockDeleteFirebaseUser.mockResolvedValue({ success: true, data: undefined });
		mockRemoveOutstandingSurveysForInterruptedRecipient.mockResolvedValue({ success: true, data: undefined });
		Object.values(mockWriteRepository).forEach((write) => write.mockResolvedValue({ id: 'recipient-1', count: 1 }));
	});

	test('attributes portal and partner-space updates to the session', async () => {
		await updateRecipient(operator, input);
		await updateRecipient(partner, input);

		expect(mockWriteRepository.updateRecipient.mock.calls.map(([audit]: unknown[]) => audit)).toEqual([
			portal,
			{ actor: { type: 'local-partner', id: 'partner-1', name: 'Partner' }, source: 'partner-space' },
		]);
	});

	test('retries survey cleanup once after committing an interruption', async () => {
		const updatedRecipient = { id: 'recipient-1', interruptedAt: new Date('2025-06-15T12:00:00.000Z') };
		mockWriteRepository.updateRecipient.mockResolvedValue(updatedRecipient);
		mockRemoveOutstandingSurveysForInterruptedRecipient
			.mockResolvedValueOnce({
				success: false,
				error: 'Survey cleanup failed',
			})
			.mockResolvedValueOnce({ success: true, data: undefined });

		const result = await updateRecipient(operator, { ...input, interrupted: true });

		expect(result).toEqual({ success: true, data: updatedRecipient });
		expect(mockRemoveOutstandingSurveysForInterruptedRecipient).toHaveBeenCalledTimes(2);
	});

	test('reports cleanup failure after retrying a committed interruption', async () => {
		const updatedRecipient = { id: 'recipient-1', interruptedAt: new Date('2025-06-15T12:00:00.000Z') };
		mockWriteRepository.updateRecipient.mockResolvedValue(updatedRecipient);
		mockRemoveOutstandingSurveysForInterruptedRecipient.mockResolvedValue({
			success: false,
			error: 'Survey cleanup failed',
		});

		const result = await updateRecipient(operator, { ...input, interrupted: true });

		expect(result).toEqual({
			success: false,
			error: 'Recipient was updated, but outstanding surveys could not be revoked. Save again to retry.',
		});
		expect(mockRemoveOutstandingSurveysForInterruptedRecipient).toHaveBeenCalledTimes(2);
	});

	test('attributes mobile app self-updates to the recipient', async () => {
		await updateRecipientSelf('recipient-1', { termsAccepted: true });

		expect(mockWriteRepository.updateRecipientSelf).toHaveBeenCalledWith(
			{ actor: { type: 'recipient', id: 'recipient-1', name: 'Ada Lovelace' }, source: 'mobile-app' },
			'recipient-1',
			{ termsAccepted: true },
			null,
		);
	});

	test('attributes program removal and deletion to the session', async () => {
		await removeRecipientFromProgram(operator, 'recipient-1');
		await deleteRecipient(operator, 'recipient-1');

		expect(mockWriteRepository.removeRecipientFromProgram).toHaveBeenCalledWith(portal, 'recipient-1', 'program-1');
		expect(mockWriteRepository.deleteRecipient).toHaveBeenCalledWith(portal, 'recipient-1', 'program-1');
		expect(mockDeleteFirebaseUser).toHaveBeenCalledWith('+23270000001');
	});

	test('keeps a flagged recipient in the program', async () => {
		const flagged = jest.replaceProperty(programRemovalContext, 'flaggedForReview', true);

		await expect(removeRecipientFromProgram(operator, 'recipient-1')).resolves.toEqual({
			success: false,
			error: 'Recipient is flagged for review. Unflag them before removing them from the program.',
		});
		expect(mockWriteRepository.removeRecipientFromProgram).not.toHaveBeenCalled();
		flagged.restore();
	});

	test('keeps the login of a recipient who was moved to another program before the delete', async () => {
		mockWriteRepository.deleteRecipient.mockResolvedValue(null);

		await expect(deleteRecipient(operator, 'recipient-1')).resolves.toMatchObject({ success: false });
		expect(mockDeleteFirebaseUser).not.toHaveBeenCalled();
	});

	test('keeps partners from deleting their recipients', async () => {
		await expect(deleteRecipient(partner, 'recipient-1')).resolves.toEqual({ success: false, error: 'Permission denied' });
		expect(mockWriteRepository.deleteRecipient).not.toHaveBeenCalled();
		expect(mockDeleteFirebaseUser).not.toHaveBeenCalled();
	});

	test('links CSV imported recipients with one import id', async () => {
		const csv = new File(
			['firstName,lastName,programId,localPartnerId\nAda,Lovelace,program-1,partner-1\nGrace,Hopper,program-1,partner-1\n'],
			'recipients.csv',
		);

		await expect(importRecipientsCsv(operator, csv)).resolves.toMatchObject({ success: true, data: { created: 2 } });

		const [first, second] = mockWriteRepository.createRecipient.mock.calls.map(([audit]: unknown[]) => audit);
		expect(first).toMatchObject({ ...portal, metadata: { operation: 'csv-import' } });
		expect(first).toHaveProperty('metadata.importId');
		expect(second).toEqual(first);
	});

	test('records why a created recipient is deleted again', async () => {
		mockCreateFirebaseUser.mockResolvedValue({ success: false, error: 'Firebase down' });

		const result = await createRecipient(operator, { ...input, paymentInformation: { code: null, phone: '+23270000004' } });

		expect(result.success).toBe(false);
		expect(mockWriteRepository.deleteRecipient).toHaveBeenCalledWith(
			{ ...portal, metadata: { reason: 'authentication-user-creation-failed' } },
			'recipient-1',
			'program-1',
		);
	});

	test('logs a created recipient that could not be deleted again', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockCreateFirebaseUser.mockResolvedValue({ success: false, error: 'Firebase down' });
		mockWriteRepository.deleteRecipient.mockResolvedValue(null);

		const result = await createRecipient(operator, { ...input, paymentInformation: { code: null, phone: '+23270000004' } });

		expect(result.success).toBe(false);
		expect(consoleError).toHaveBeenCalledWith('Recipient without a login was kept because they left the program', {
			recipientId: 'recipient-1',
			programId: 'program-1',
		});
		consoleError.mockRestore();
	});
});
