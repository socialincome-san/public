import {
	Currency,
	Gender,
	PayoutInterval,
	PayoutStatus,
	ProgramPermission,
	type CountryCode,
} from '@/generated/prisma/enums';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import type { AuditContext } from '@/lib/audit/audit-types';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { parseCsvOptionalFields, parseCsvText, stringifyCsv } from '@/lib/utils/csv';
import { now } from '@/lib/utils/now';
import {
	createFirebaseUserByPhoneNumber,
	decodeFirebaseTokenFromRequest,
	deleteFirebaseUserByPhoneNumberIfExists,
	getPhoneNumberFromFirebaseToken,
	isPhoneNumberOwnedByUid,
	updateFirebaseUserByPhoneNumber,
} from '@/modules/auth/auth.service';
import type { Session } from '@/modules/auth/auth.types';
import { getLocalPartnerFilterOption, getLocalPartnerOptions } from '@/modules/local-partners/local-partner.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import type { ProgramAccess as AccessibleProgram } from '@/modules/program-access/program-access.types';
import { getProgramNameById } from '@/modules/programs/program-reference.service';
import { removeOutstandingSurveysForInterruptedRecipient } from '@/modules/surveys/survey-interruption.service';
import { differenceInCalendarDays, startOfDay, subDays } from 'date-fns';
import {
	canCreateRecipient,
	canExportRecipients,
	canReadRecipient,
	canRemoveRecipientFromProgram,
	canUpdateRecipient,
	hasOperatorAccess,
} from './recipient.permissions';
import * as recipientRepository from './recipient.repository.read';
import * as recipientWriteRepository from './recipient.repository.write';
import {
	recipientCreateSchema,
	recipientCsvFileSchema,
	recipientIdSchema,
	recipientSelfUpdateSchema,
	recipientUpdateSchema,
	type BulkRecipientGenderUpdate,
	type BulkRecipientStartDateUpdate,
	type BulkUpdateRecipientGenderInput,
	type BulkUpdateRecipientStartDateInput,
	type CreateRecipientInput,
	type UpdateRecipientInput,
	type UpdateRecipientSelfInput,
} from './recipient.schemas';
import {
	OBFUSCATED_SENTINEL,
	PublicRecipientTableView,
	PublicRecipientTableViewRow,
	RecipientFilterOption,
	RecipientFormOptions,
	RecipientLifecycleStatus,
	RecipientLifecycleStatusFromExpectedIntervalsInput,
	RecipientLifecycleStatusInput,
	RecipientMessagingTarget,
	RecipientMonthlySummarySource,
	RecipientOption,
	RecipientPaginatedTableView,
	RecipientPayload,
	RecipientProgramAssignment,
	RecipientProgramFilterOption,
	RecipientStatusBreakdown,
	RecipientStatusBreakdownScope,
	RecipientTableQuery,
	RecipientTableViewRow,
	RecipientUpcomingOnboardingPaginatedTableView,
	RecipientWithPaymentInfo,
	SurveyRecipientOption,
	UnassignedRecipientCountry,
	UpcomingOnboardingTableViewRow,
	type BulkRecipientStartDateWrite,
	type BulkRecipientUpdateResult,
	type BulkRecipientWrite,
	type PayoutProcessRecipient,
} from './recipient.types';

export const getRecipientMonthlySummarySource = async (
	from: Date,
	to: Date,
): Promise<Result<RecipientMonthlySummarySource>> => {
	try {
		return resultOk(await recipientRepository.findRecipientMonthlySummarySource(from, to));
	} catch (error) {
		console.error('Could not fetch recipient monthly summary source', { error });

		return resultFail('Could not fetch recipient monthly summary source');
	}
};

const validateRecipientCreateInput = (input: CreateRecipientInput): Result<CreateRecipientInput> => {
	const parsedInput = recipientCreateSchema.safeParse(input);

	return parsedInput.success ? resultOk(parsedInput.data) : resultFail('Invalid input.');
};

const validateRecipientUpdateInput = (input: UpdateRecipientInput): Result<UpdateRecipientInput> => {
	const parsedInput = recipientUpdateSchema.safeParse(input);

	return parsedInput.success ? resultOk(parsedInput.data) : resultFail('Invalid input.');
};

const validateRecipientCreateUniqueness = async (input: CreateRecipientInput): Promise<Result<void>> => {
	if (input.contact.phone && input.paymentInformation.phone === input.contact.phone) {
		return resultFail('Contact phone and payment phone must be different.');
	}

	if (input.contact.email && (await recipientRepository.findContactByEmail(input.contact.email))) {
		return resultFail('A contact with this email already exists.');
	}

	if (input.contact.phone && (await recipientRepository.findPhoneByNumber(input.contact.phone))) {
		return resultFail('A contact with this phone number already exists.');
	}

	if (input.paymentInformation.phone && (await recipientRepository.findPhoneByNumber(input.paymentInformation.phone))) {
		return resultFail('A payment phone number with this value already exists.');
	}

	if (
		input.paymentInformation.code &&
		(await recipientRepository.findPaymentInformationByCode(input.paymentInformation.code))
	) {
		return resultFail('A payment code with this value already exists.');
	}

	return resultOk(undefined);
};

const validateRecipientUpdateUniqueness = async (
	input: UpdateRecipientInput,
	context: RecipientUpdateUniquenessContext,
): Promise<Result<void>> => {
	if (input.contact.phone && input.paymentInformation.phone === input.contact.phone) {
		return resultFail('Contact phone and payment phone must be different.');
	}

	if (input.contact.email && input.contact.email !== context.existingEmail) {
		const conflict = await recipientRepository.findContactByEmail(input.contact.email);
		if (conflict && conflict.id !== context.existingContactId) {
			return resultFail('A contact with this email already exists.');
		}
	}

	const contactPhone = input.contact.phone ?? null;
	if (contactPhone && contactPhone !== context.existingContactPhoneNumber) {
		const conflict = await recipientRepository.findPhoneByNumber(contactPhone);
		if (conflict && conflict.id !== context.existingContactPhoneId) {
			return resultFail('A contact with this phone number already exists.');
		}
	}

	const paymentPhone = input.paymentInformation.phone ?? null;
	if (paymentPhone && paymentPhone !== context.existingPaymentPhoneNumber) {
		const conflict = await recipientRepository.findPhoneByNumber(paymentPhone);
		if (conflict && conflict.id !== context.existingPaymentPhoneId) {
			return resultFail('A payment phone number with this value already exists.');
		}
	}

	if (input.paymentInformation.code && input.paymentInformation.code !== context.existingPaymentCode) {
		const conflict = await recipientRepository.findPaymentInformationByCode(input.paymentInformation.code);
		if (conflict && conflict.id !== context.existingPaymentInformationId) {
			return resultFail('A payment code with this value already exists.');
		}
	}

	return resultOk(undefined);
};

export const createRecipient = async (
	session: Session,
	input: CreateRecipientInput,
	auditMetadata?: AuditContext['metadata'],
): Promise<Result<RecipientWriteResult>> => {
	try {
		const inputResult = validateRecipientCreateInput(input);
		if (!inputResult.success) {
			return resultFail(inputResult.error);
		}

		const recipientInput = inputResult.data;
		if (!recipientInput.programId) {
			return resultFail('No program specified for recipient creation');
		}

		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		let partnerHasRecipientInProgram = false;
		if (session.type === 'local-partner') {
			const existingInProgram = await recipientRepository.countRecipientsForProgramsAndLocalPartners(
				[recipientInput.programId],
				[session.id],
			);
			partnerHasRecipientInProgram = existingInProgram > 0;
		}

		if (!canCreateRecipient(session, recipientInput.programId, accessResult.data, partnerHasRecipientInProgram)) {
			return resultFail('Permission denied');
		}

		if (session.type === 'local-partner') {
			recipientInput.localPartnerId = session.id;
		}
		if (!recipientInput.localPartnerId) {
			return resultFail('No local partner specified for recipient creation');
		}

		const uniquenessResult = await validateRecipientCreateUniqueness(recipientInput);
		if (!uniquenessResult.success) {
			return resultFail(uniquenessResult.error);
		}

		const audit = { ...getSessionAuditContext(session), metadata: auditMetadata };
		const createdRecipient = await recipientWriteRepository.createRecipient(audit, recipientInput);
		const paymentPhone = recipientInput.paymentInformation.phone;
		if (!paymentPhone) {
			return resultOk(createdRecipient);
		}

		const firebaseResult = await createFirebaseUserByPhoneNumber(paymentPhone);
		if (firebaseResult.success) {
			return resultOk(createdRecipient);
		}

		await compensateFailedRecipientCreation(audit, createdRecipient.id);

		return resultFail('Could not create recipient. Please try again later.');
	} catch (error) {
		console.error(error);

		return resultFail('Could not create recipient. Please try again later.');
	}
};

export const bulkUpdateRecipientStartDates = async (
	session: Session,
	input: BulkUpdateRecipientStartDateInput,
): Promise<Result<BulkRecipientUpdateResult<BulkRecipientStartDateUpdate>>> => {
	try {
		const recipientsResult = await getRecipientsForBulkUpdate(
			session,
			input.updates.map(({ recipientId }) => recipientId),
		);
		if (!recipientsResult.success) {
			return resultFail(recipientsResult.error);
		}

		const nowDate = now();
		const writes: BulkRecipientStartDateWrite[] = [];
		let skippedCount = 0;
		for (const { recipientId, startDate, replaces } of input.updates) {
			const recipient = recipientsResult.data.get(recipientId);
			if (!recipient) {
				return resultFail('One or more recipients were not found.');
			}
			if (replaces !== undefined) {
				if (recipient.startDate?.getTime() !== replaces?.getTime()) {
					return resultFail(BULK_UNDO_CONFLICT);
				}
			} else if (!isFutureRecipient(recipient, nowDate)) {
				skippedCount += 1;
				continue;
			}
			if (recipient.startDate?.getTime() !== startDate?.getTime()) {
				writes.push({
					recipientId,
					programId: recipient.programId,
					suspendedAt: recipient.suspendedAt,
					interruptedAt: recipient.interruptedAt,
					from: recipient.startDate,
					to: startDate,
				});
			}
		}
		if (writes.length === 0) {
			return resultFail(skippedCount > 0 ? 'Only future recipients can get a new start date.' : BULK_NO_CHANGES);
		}

		await recipientWriteRepository.updateRecipientStartDatesBulk(getSessionAuditContext(session), writes);

		return resultOk({
			updatedCount: writes.length,
			skippedCount,
			undoUpdates: writes.map(({ recipientId, from, to }) => ({ recipientId, startDate: from, replaces: to })),
		});
	} catch (error) {
		console.error('Could not bulk update recipient start dates', { error });

		return resultFail('Could not update recipients. Please try again later.');
	}
};

export const bulkUpdateRecipientGenders = async (
	session: Session,
	input: BulkUpdateRecipientGenderInput,
): Promise<Result<BulkRecipientUpdateResult<BulkRecipientGenderUpdate>>> => {
	try {
		const recipientsResult = await getRecipientsForBulkUpdate(
			session,
			input.updates.map(({ recipientId }) => recipientId),
		);
		if (!recipientsResult.success) {
			return resultFail(recipientsResult.error);
		}

		const writes: BulkRecipientWrite<Gender | null>[] = [];
		for (const { recipientId, gender, replaces } of input.updates) {
			const recipient = recipientsResult.data.get(recipientId);
			if (!recipient) {
				return resultFail('One or more recipients were not found.');
			}
			if (replaces !== undefined && recipient.contact.gender !== replaces) {
				return resultFail(BULK_UNDO_CONFLICT);
			}
			if (recipient.contact.gender !== gender) {
				writes.push({ recipientId, programId: recipient.programId, from: recipient.contact.gender, to: gender });
			}
		}
		if (writes.length === 0) {
			return resultFail(BULK_NO_CHANGES);
		}

		await recipientWriteRepository.updateRecipientGendersBulk(getSessionAuditContext(session), writes);

		return resultOk({
			updatedCount: writes.length,
			skippedCount: 0,
			undoUpdates: writes.map(({ recipientId, from, to }) => ({ recipientId, gender: from, replaces: to })),
		});
	} catch (error) {
		console.error('Could not bulk update recipient genders', { error });

		return resultFail('Could not update recipients. Please try again later.');
	}
};

const BULK_UNDO_CONFLICT = 'Could not undo, because some recipients were changed in the meantime.';
const BULK_NO_CHANGES = 'The selected recipients already have this value.';

type BulkUpdateRecipient = Awaited<ReturnType<typeof recipientRepository.findRecipientsForBulkUpdate>>[number];

const getRecipientsForBulkUpdate = async (
	session: Session,
	recipientIds: string[],
): Promise<Result<Map<string, BulkUpdateRecipient>>> => {
	if (session.type !== 'user') {
		return resultFail('Permission denied');
	}

	const accessResult = await getActorAccessiblePrograms(session);
	if (!accessResult.success) {
		return resultFail(accessResult.error);
	}

	const recipients = await recipientRepository.findRecipientsForBulkUpdate(recipientIds);
	const hasOperatorAccessToAll = recipients.every(
		({ programId }) => getProgramPermission(accessResult.data, programId) === ProgramPermission.operator,
	);
	if (!hasOperatorAccessToAll) {
		return resultFail('Permission denied');
	}

	return resultOk(new Map(recipients.map((recipient) => [recipient.id, recipient])));
};

const isFutureRecipient = (recipient: BulkUpdateRecipient, nowDate: Date): boolean => {
	if (!recipient.program) {
		return true;
	}

	const paidCountResult = countPaidOrConfirmedPayouts(recipient.payouts);
	const statusResult = getRecipientLifecycleStatus({
		startDate: recipient.startDate,
		suspendedAt: recipient.suspendedAt,
		interruptedAt: recipient.interruptedAt,
		paidOrConfirmedCount: paidCountResult.success ? paidCountResult.data : 0,
		programDurationInMonths: recipient.program.programDurationInMonths,
		payoutInterval: recipient.program.payoutInterval,
		nowDate,
	});

	return statusResult.success && statusResult.data === 'future';
};

export const updateRecipient = async (
	session: Session,
	input: UpdateRecipientInput,
): Promise<Result<RecipientWriteResult>> => {
	if (session.type === 'contributor') {
		return resultFail('Permission denied');
	}

	const inputResult = validateRecipientUpdateInput(input);
	if (!inputResult.success) {
		return resultFail(inputResult.error);
	}

	const recipientInput = inputResult.data;
	let firebaseCompensation: FirebaseCompensation | null = null;

	try {
		const existing = await recipientRepository.findRecipientForUpdate(recipientInput.id);
		if (!existing) {
			return resultFail('Recipient not found');
		}

		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		if (!canUpdateRecipient(session, existing, recipientInput.programId, accessResult.data)) {
			return resultFail('Permission denied');
		}

		if (session.type === 'local-partner') {
			recipientInput.localPartnerId = undefined;
			recipientInput.programId = undefined;
		}

		const uniquenessResult = await validateRecipientUpdateUniqueness(recipientInput, {
			existingContactId: existing.contact.id,
			existingEmail: existing.contact.email,
			existingContactPhoneId: existing.contact.phone?.id ?? null,
			existingContactPhoneNumber: existing.contact.phone?.number ?? null,
			existingPaymentInformationId: existing.paymentInformation?.id ?? null,
			existingPaymentCode: existing.paymentInformation?.code ?? null,
			existingPaymentPhoneId: existing.paymentInformation?.phone?.id ?? null,
			existingPaymentPhoneNumber: existing.paymentInformation?.phone?.number ?? null,
		});
		if (!uniquenessResult.success) {
			return resultFail(uniquenessResult.error);
		}

		const previousPaymentPhone = existing.paymentInformation?.phone?.number ?? null;
		const nextPaymentPhone = recipientInput.paymentInformation.phone ?? null;
		const firebaseResult = await synchronizeFirebasePaymentPhone(previousPaymentPhone, nextPaymentPhone);
		if (!firebaseResult.success) {
			return resultFail(firebaseResult.error);
		}
		firebaseCompensation = firebaseResult.data;

		const updatedRecipient = await recipientWriteRepository.updateRecipient(
			getSessionAuditContext(session),
			recipientInput,
			{
				contactId: existing.contact.id,
				contactPhoneId: existing.contact.phone?.id,
				contactPhoneNumber: existing.contact.phone?.number,
				contactAddressId: existing.contact.address?.id,
				paymentInformationId: existing.paymentInformation?.id,
				paymentPhoneId: existing.paymentInformation?.phone?.id,
				paymentPhoneNumber: existing.paymentInformation?.phone?.number,
				interruptedAt: existing.interruptedAt,
			},
		);
		// Runs on every save of an interrupted recipient, so saving again retries a failed cleanup.
		if (updatedRecipient.interruptedAt) {
			const cleanupAudit = getSessionAuditContext(session);
			let cleanupResult = await removeOutstandingSurveysForInterruptedRecipient(cleanupAudit, updatedRecipient.id);
			if (!cleanupResult.success) {
				cleanupResult = await removeOutstandingSurveysForInterruptedRecipient(cleanupAudit, updatedRecipient.id);
			}
			if (!cleanupResult.success) {
				console.error('Could not remove outstanding surveys of interrupted recipient', {
					recipientId: updatedRecipient.id,
					error: cleanupResult.error,
				});

				return resultFail('Recipient was updated, but outstanding surveys could not be revoked. Save again to retry.');
			}
		}

		return resultOk(updatedRecipient);
	} catch (error) {
		console.error(error);
		if (firebaseCompensation) {
			await compensateFirebaseChange(firebaseCompensation);
		}

		return resultFail('Could not update recipient. Please try again later.');
	}
};

export const updateRecipientSelf = async (
	recipientId: string,
	input: UpdateRecipientSelfInput,
): Promise<Result<RecipientWithPaymentInfo>> => {
	const recipientIdResult = recipientIdSchema.safeParse(recipientId);
	if (!recipientIdResult.success) {
		return resultFail('Recipient id is required.');
	}

	const inputResult = recipientSelfUpdateSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	let firebaseCompensation: FirebaseCompensation | null = null;

	try {
		const existing = await recipientRepository.findRecipientForSelfUpdate(recipientIdResult.data);
		if (!existing) {
			return resultFail('Recipient not found');
		}

		const previousPaymentPhone = existing.paymentInformation?.phone?.number ?? null;
		const nextPaymentPhone = inputResult.data.paymentPhone ?? previousPaymentPhone;
		if (previousPaymentPhone && nextPaymentPhone && previousPaymentPhone !== nextPaymentPhone) {
			const firebaseResult = await updateFirebaseUserByPhoneNumber(previousPaymentPhone, nextPaymentPhone);
			if (!firebaseResult.success) {
				console.error('Could not update recipient Firebase phone number', { error: firebaseResult.error });

				return resultFail('Could not update recipient authentication phone number');
			}
			firebaseCompensation = {
				kind: 'changed',
				previousPhone: previousPaymentPhone,
				nextPhone: nextPaymentPhone,
			};
		}

		const updatedRecipient = await recipientWriteRepository.updateRecipientSelf(
			{
				actor: {
					type: 'recipient',
					id: recipientIdResult.data,
					name: `${existing.contact.firstName} ${existing.contact.lastName}`,
				},
				source: 'mobile-app',
			},
			recipientIdResult.data,
			inputResult.data,
			existing.paymentInformation?.code ?? null,
		);

		return resultOk(updatedRecipient);
	} catch (error) {
		console.error(error);
		if (firebaseCompensation) {
			await compensateFirebaseChange(firebaseCompensation);
		}

		return resultFail('Failed to update recipient');
	}
};

export const removeRecipientFromProgram = async (session: Session, recipientId: string): Promise<Result<{ id: string }>> => {
	try {
		const idResult = recipientIdSchema.safeParse(recipientId);
		if (!idResult.success) {
			return resultFail('Recipient id is required.');
		}

		const existing = await recipientRepository.findRecipientForProgramRemoval(idResult.data);
		if (!existing) {
			return resultFail('Recipient not found');
		}
		if (!existing.programId) {
			return resultFail('Recipient is already in the pool');
		}

		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (!canRemoveRecipientFromProgram(session, existing.programId, accessResult.data)) {
			return resultFail('Permission denied');
		}
		if (existing._count.payouts > 0) {
			return resultFail('Recipient has payouts and cannot be removed from the program.');
		}

		const removal = await recipientWriteRepository.removeRecipientFromProgram(
			getSessionAuditContext(session),
			idResult.data,
			existing.programId,
		);
		if (removal.count === 0) {
			return resultFail(
				'Either the recipient has payouts and cannot be removed from the program, or the program was changed.',
			);
		}

		return resultOk({ id: idResult.data });
	} catch (error) {
		console.error(error);

		return resultFail('Could not remove recipient from program');
	}
};

export const deleteRecipient = async (session: Session, recipientId: string): Promise<Result<{ id: string }>> => {
	try {
		const idResult = recipientIdSchema.safeParse(recipientId);
		if (!idResult.success) {
			return resultFail('Recipient id is required.');
		}

		const existing = await recipientRepository.findRecipientForDeletion(idResult.data);
		if (!existing) {
			return resultFail('Recipient not found');
		}

		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (!canReadRecipient(session, existing, accessResult.data)) {
			return resultFail('Permission denied');
		}

		await recipientWriteRepository.deleteRecipient(getSessionAuditContext(session), existing.id);

		const paymentPhone = existing.paymentInformation?.phone?.number;
		if (paymentPhone) {
			const firebaseResult = await deleteFirebaseUserByPhoneNumberIfExists(paymentPhone);
			if (!firebaseResult.success) {
				console.warn('Recipient deleted in DB but Firebase user deletion failed', {
					recipientId: existing.id,
					paymentPhone,
					error: firebaseResult.error,
				});
			}
		}

		return resultOk({ id: existing.id });
	} catch (error) {
		console.error(error);

		return resultFail('Could not delete recipient. Please try again later.');
	}
};

/** Moves every recipient of a program back to the pool, e.g. before the program is deleted. The caller authorizes. */
export const removeRecipientsFromProgram = async (audit: AuditContext, programId: string): Promise<Result<void>> => {
	try {
		const recipients = await recipientRepository.findRecipientIdsByProgram(programId);
		await recipientWriteRepository.removeRecipientsFromProgram(
			audit,
			recipients.map(({ id }) => id),
			programId,
		);

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not unassign recipients from program', { programId, error });

		return resultFail('Could not unassign recipients from program');
	}
};

/** Who acts when a recipient writes, e.g. in the app or on a survey page, with the name the audit log shows. */
export const getRecipientAuditContext = async (
	recipientId: string,
	source: AuditContext['source'],
): Promise<Result<AuditContext>> => {
	try {
		const recipient = await recipientRepository.findRecipientName(recipientId);

		return resultOk({
			actor: {
				type: 'recipient',
				id: recipientId,
				name: recipient ? `${recipient.contact.firstName} ${recipient.contact.lastName}` : null,
			},
			source,
		});
	} catch (error) {
		console.error('Could not load recipient for the audit context', { recipientId, error });

		return resultFail('Could not load recipient');
	}
};

/** Candidates are recipient rows, so the candidates module stores their audit events with this entity. */
export const recipientAuditedEntity = recipientWriteRepository.recipientEntity;

export const getRecipientById = async (session: Session, recipientId: string): Promise<Result<RecipientPayload>> => {
	try {
		const idResult = recipientIdSchema.safeParse(recipientId);
		if (!idResult.success) {
			return resultFail('Recipient id is required.');
		}

		const recipient = await recipientRepository.findRecipient(idResult.data);
		if (!recipient) {
			return resultFail('Recipient not found');
		}

		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (
			!canReadRecipient(
				session,
				{
					programId: recipient.program?.id ?? null,
					localPartnerId: recipient.localPartner.id,
				},
				accessResult.data,
			)
		) {
			return resultFail('Permission denied');
		}

		const address = recipient.contact.address;

		return resultOk({
			...recipient,
			contact: {
				...recipient.contact,
				address: address?.country ? { ...address, country: address.country } : null,
			},
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipient');
	}
};

// Label for a recipient filter set by a link; null when the recipient is outside the given programs
export const getRecipientFilterOption = async (
	recipientId: string,
	programIds: string[],
): Promise<Result<RecipientFilterOption | null>> => {
	try {
		const recipient = await recipientRepository.findRecipientFilterOption(recipientId, programIds);

		return resultOk(
			recipient ? { id: recipient.id, name: `${recipient.contact.firstName} ${recipient.contact.lastName}`.trim() } : null,
		);
	} catch (error) {
		console.error('Could not fetch recipient filter option', { recipientId, error });

		return resultFail('Could not fetch recipient filter option');
	}
};

export const getEditableRecipientOptions = async (userId: string): Promise<Result<RecipientOption[]>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const programIds = accessResult.data
			.filter(({ permission }) => permission === ProgramPermission.operator)
			.map(({ programId }) => programId);
		if (programIds.length === 0) {
			return resultOk([]);
		}

		const recipients = await recipientRepository.findEditableRecipientOptions(programIds);

		return resultOk(
			recipients.map(({ id, contact }) => ({
				id,
				fullName: `${contact.firstName} ${contact.lastName}`,
			})),
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch editable recipient options');
	}
};

export const getRecipientFormOptions = async (session: Session): Promise<Result<RecipientFormOptions>> => {
	if (session.type !== 'user') {
		return resultOk({ programs: [], localPartner: [] });
	}

	try {
		const accessResult = await getAccessiblePrograms(session.id);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const programs = accessResult.data
			.filter(({ permission }) => permission === ProgramPermission.operator)
			.map(({ programId, programName }) => ({ id: programId, name: programName }));
		const localPartnerResult = await getLocalPartnerOptions();
		if (!localPartnerResult.success) {
			return resultFail(localPartnerResult.error);
		}

		return resultOk({ programs, localPartner: localPartnerResult.data });
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipient options');
	}
};

export const getSurveyRecipients = async (programIds: string[]): Promise<Result<SurveyRecipientOption[]>> => {
	try {
		return resultOk(await recipientRepository.findSurveyRecipients(programIds, now()));
	} catch (error) {
		console.error(error);

		return resultFail('Could not get survey recipients');
	}
};

const getRecipientByPaymentPhoneNumber = async (phoneNumber: string): Promise<Result<RecipientWithPaymentInfo | null>> => {
	try {
		return resultOk(await recipientRepository.findRecipientByPaymentPhoneNumber(phoneNumber));
	} catch (error) {
		console.error(error);

		return resultFail('Could not find recipient by phone number');
	}
};

export const getRecipientProgramAssignment = async (
	recipientId: string,
): Promise<Result<RecipientProgramAssignment | null>> => {
	try {
		return resultOk(await recipientRepository.findRecipientOwnership(recipientId));
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipient program assignment');
	}
};

export const getPayoutProcessRecipients = async (
	programIds: string[],
	mobileMoneyProviderIds: string[],
): Promise<Result<PayoutProcessRecipient[]>> => {
	try {
		const recipients = await recipientRepository.findPayoutProcessRecipients(programIds, mobileMoneyProviderIds);

		return resultOk(
			recipients.flatMap((recipient) => {
				if (!recipient.program) {
					return [];
				}

				return [
					{
						id: recipient.id,
						startDate: recipient.startDate,
						suspendedAt: recipient.suspendedAt,
						interruptedAt: recipient.interruptedAt,
						contact: recipient.contact,
						paymentInformation: recipient.paymentInformation,
						program: {
							payoutPerInterval: Number(recipient.program.payoutPerInterval),
							payoutCurrency: recipient.program.country.currency,
							payoutCountryCode: recipient.program.country.isoCode,
							programDurationInMonths: recipient.program.programDurationInMonths,
							payoutInterval: recipient.program.payoutInterval,
						},
						payouts: recipient.payouts,
					},
				];
			}),
		);
	} catch (error) {
		console.error('Could not fetch payout process recipients', { error });

		return resultFail('Could not fetch payout recipients');
	}
};

export const getRecipientMessagingTargets = async (recipientIds: string[]): Promise<Result<RecipientMessagingTarget[]>> => {
	try {
		return resultOk(await recipientRepository.findRecipientMessagingTargets(recipientIds));
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipient messaging targets');
	}
};

export const getAuthenticatedRecipientFromRequest = async (request: Request): Promise<Result<RecipientWithPaymentInfo>> => {
	try {
		const tokenResult = await decodeFirebaseTokenFromRequest(request);
		if (!tokenResult.success) {
			return resultFail(tokenResult.error, 401);
		}

		const phoneResult = getPhoneNumberFromFirebaseToken(tokenResult.data);
		if (!phoneResult.success || !phoneResult.data) {
			return resultFail('Phone number not present in token', 400);
		}
		const phone = phoneResult.data;

		if (shouldBypassRecipientAuthentication(phone)) {
			return resultOk(createAppReviewRecipient(phone));
		}

		// A token keeps its phone claim until it expires, even after the number moved to another recipient.
		const ownerResult = await isPhoneNumberOwnedByUid(phone, tokenResult.data.uid);
		if (!ownerResult.success) {
			return resultFail(ownerResult.error, 500);
		}
		if (!ownerResult.data) {
			return resultFail('Phone number no longer belongs to this login', 401);
		}

		const recipientResult = await getRecipientByPaymentPhoneNumber(phone);
		if (!recipientResult.success) {
			return resultFail(recipientResult.error, 500);
		}

		const recipient = recipientResult.data;
		if (!recipient?.paymentInformation || !recipient.program) {
			console.warn('No recipient found for authenticated phone', { phone: maskPhoneNumber(phone) });

			return resultFail('No recipient found for authenticated phone', 404);
		}

		return resultOk(recipient);
	} catch (error) {
		console.error(error);

		return resultFail('Could not resolve recipient from request');
	}
};

export const exportRecipientsCsv = async (session: Session): Promise<Result<string>> => {
	if (!canExportRecipients(session)) {
		return resultFail('Permission denied');
	}

	try {
		const accessResult = await getActorAccessiblePrograms(session);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const programIds =
			session.type === 'user'
				? accessResult.data
						.filter(({ permission }) => permission === ProgramPermission.operator)
						.map(({ programId }) => programId)
				: undefined;
		const recipients = await recipientRepository.findRecipientsForCsvExport({
			programIds,
			localPartnerId: session.type === 'local-partner' ? session.id : undefined,
		});
		const rows = recipients.map((recipient) => ({
			id: recipient.id,
			createdAt: formatCsvDate(recipient.createdAt),
			updatedAt: formatCsvDate(recipient.updatedAt),
			programId: recipient.program?.id ?? '',
			programName: recipient.program?.name ?? '',
			localPartnerId: recipient.localPartner?.id ?? '',
			localPartnerName: recipient.localPartner?.name ?? '',
			startDate: formatCsvDate(recipient.startDate),
			suspendedAt: formatCsvDate(recipient.suspendedAt),
			suspensionReason: recipient.suspensionReason ?? '',
			interruptedAt: formatCsvDate(recipient.interruptedAt),
			interruptionComment: recipient.interruptionComment ?? '',
			successorName: recipient.successorName ?? '',
			termsAccepted: recipient.termsAccepted ? 'true' : 'false',
			contactId: recipient.contact?.id ?? '',
			contactFirstName: recipient.contact?.firstName ?? '',
			contactLastName: recipient.contact?.lastName ?? '',
			contactCallingName: recipient.contact?.callingName ?? '',
			contactEmail: recipient.contact?.email ?? '',
			contactGender: recipient.contact?.gender ?? '',
			contactLanguage: recipient.contact?.language ?? '',
			contactDateOfBirth: formatCsvDate(recipient.contact?.dateOfBirth),
			contactProfession: recipient.contact?.profession ?? '',
			contactPhone: recipient.contact?.phone?.number ?? '',
			contactAddressStreet: recipient.contact?.address?.street ?? '',
			contactAddressNumber: recipient.contact?.address?.number ?? '',
			contactAddressZip: recipient.contact?.address?.zip ?? '',
			contactAddressCity: recipient.contact?.address?.city ?? '',
			contactAddressCountry: recipient.contact?.address?.country ?? '',
			paymentInformationId: recipient.paymentInformation?.id ?? '',
			paymentMobileMoneyProviderId: recipient.paymentInformation?.mobileMoneyProvider?.id ?? '',
			paymentMobileMoneyProviderName: recipient.paymentInformation?.mobileMoneyProvider?.name ?? '',
			paymentCode: recipient.paymentInformation?.code ?? '',
			paymentPhone: recipient.paymentInformation?.phone?.number ?? '',
		}));

		return resultOk(stringifyCsv(rows, CSV_HEADERS));
	} catch (error) {
		console.error(error);

		return resultFail('Could not export recipients CSV');
	}
};

export const getPublicRecipientsTableView = async (programId: string): Promise<Result<PublicRecipientTableView>> => {
	try {
		const programResult = await getProgramNameById(programId);
		if (!programResult.success) {
			return resultFail(programResult.error);
		}

		const { recipients, totalCount } = await recipientRepository.findPublicRecipientTableSource(
			programId,
			PUBLIC_RECIPIENTS_MAX_ROWS,
		);

		return resultOk({
			tableRows: mapPublicRecipientTableRows(recipients, now()),
			totalCount,
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch public recipients');
	}
};

export const getPaginatedRecipientTableView = async (
	userId: string,
	query: RecipientTableQuery,
): Promise<Result<RecipientPaginatedTableView>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		return getPaginatedTableViewForPrograms(
			accessResult.data.filter(({ permission }) => permission === ProgramPermission.operator),
			query,
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipients');
	}
};

export const getPaginatedRecipientTableViewByProgramId = async (
	userId: string,
	programId: string,
	query: RecipientTableQuery,
): Promise<Result<RecipientPaginatedTableView>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		return getPaginatedTableViewForPrograms(
			accessResult.data.filter(({ programId: accessibleProgramId }) => accessibleProgramId === programId),
			{ ...query, programId },
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch program recipients');
	}
};

export const getPaginatedUpcomingOnboardingRecipientTableView = async (
	userId: string,
	query: RecipientTableQuery,
): Promise<Result<RecipientUpcomingOnboardingPaginatedTableView>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const programs = accessResult.data.filter(({ permission }) => permission === ProgramPermission.operator);
		const programFilterOptions = getProgramFilterOptions(programs);
		if (programs.length === 0) {
			return resultOk({ tableRows: [], totalCount: 0, programFilterOptions: [] });
		}

		const selectedProgramId = normalizeOptionalFilter(query.programId);
		const programIds = programs.map(({ programId }) => programId);
		if (selectedProgramId && !programIds.includes(selectedProgramId)) {
			return resultOk({ tableRows: [], totalCount: 0, programFilterOptions });
		}

		const today = startOfDay(now());
		const { recipients, totalCount } = await recipientRepository.findUpcomingOnboardingRecipientTableSource({
			programIds,
			query,
			startOfToday: today,
		});
		const tableRows: UpcomingOnboardingTableViewRow[] = recipients.map((recipient) => {
			const startDate = recipient.startDate ?? today;

			return {
				id: recipient.id,
				recipientName: `${recipient.contact?.firstName ?? ''} ${recipient.contact?.lastName ?? ''}`.trim(),
				programId: recipient.program?.id ?? '',
				programName: recipient.program?.name ?? '',
				localPartnerName: recipient.localPartner?.name ?? '',
				communicationPhoneNumber: recipient.contact?.phone?.number ?? null,
				startDate,
				daysUntilStart: differenceInCalendarDays(startOfDay(startDate), today),
				createdAt: recipient.createdAt,
			};
		});

		return resultOk({ tableRows, totalCount, programFilterOptions });
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch upcoming onboarding recipients');
	}
};

export const getPaginatedRecipientTableViewByLocalPartnerId = async (
	localPartnerId: string,
	query: RecipientTableQuery,
): Promise<Result<RecipientPaginatedTableView>> => {
	try {
		const selectedStatus = parseRecipientStatusFilter(query.recipientStatus);
		const shouldProcessRows =
			query.sortBy === 'status' ||
			query.sortBy === 'paymentCode' ||
			query.sortBy === 'payoutsProgressPercent' ||
			Boolean(selectedStatus);
		const [{ recipients, totalCount }, filterSource] = await Promise.all([
			recipientRepository.findLocalPartnerRecipientTableSource({
				localPartnerId,
				query,
				paginate: !shouldProcessRows,
			}),
			recipientRepository.findLocalPartnerRecipientProgramFilterSource(localPartnerId),
		]);

		let tableRows = mapRecipientTableRows(recipients, [], false, now(), ProgramPermission.operator, false);
		tableRows = processRecipientRows(tableRows, query, selectedStatus);

		const skip = (query.page - 1) * query.pageSize;
		const programFilterOptions = Array.from(
			new Map(
				filterSource
					.filter(({ program }) => Boolean(program))
					.map(({ program }) => [program?.id ?? '', { id: program?.id ?? '', name: program?.name ?? '' }]),
			).values(),
		)
			.filter(({ id }) => id !== '')
			.sort((left, right) => left.name.localeCompare(right.name));

		return resultOk({
			tableRows: shouldProcessRows ? tableRows.slice(skip, skip + query.pageSize) : tableRows,
			totalCount: shouldProcessRows ? tableRows.length : totalCount,
			permission: ProgramPermission.operator,
			programFilterOptions,
			localPartnerFilterOptions: [],
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recipients for local partner');
	}
};

export const importRecipientsCsv = async (session: Session, file: File): Promise<Result<{ created: number }>> => {
	try {
		const fileResult = recipientCsvFileSchema.safeParse(file);
		if (!fileResult.success) {
			return resultFail('Invalid CSV file');
		}

		const rows = parseCsvText(await fileResult.data.text());
		const recipients: CreateRecipientInput[] = [];
		const errors: string[] = [];

		for (const [index, row] of rows.entries()) {
			const rowNumber = index + 1;
			const rowResult = mapCsvRowToRecipient(rowNumber, row);
			if (!rowResult.success) {
				errors.push(rowResult.error);
				continue;
			}

			const inputResult = validateRecipientCreateInput(rowResult.data);
			if (!inputResult.success) {
				errors.push(`Row ${rowNumber}: ${inputResult.error}`);
				continue;
			}

			const uniquenessResult = await validateRecipientCreateUniqueness(inputResult.data);
			if (!uniquenessResult.success) {
				errors.push(`Row ${rowNumber}: ${uniquenessResult.error}`);
				continue;
			}

			recipients.push(inputResult.data);
		}

		if (errors.length > 0) {
			console.warn('Recipient CSV validation failed', { errors });

			return resultFail('CSV contains invalid recipient data');
		}

		const importId = crypto.randomUUID();
		for (const recipient of recipients) {
			const createResult = await createRecipient(session, recipient, { operation: 'csv-import', importId });
			if (!createResult.success) {
				console.error('Could not create recipient from CSV', { error: createResult.error });

				return resultFail('Could not create recipient from CSV');
			}
		}

		return resultOk({ created: recipients.length });
	} catch (error) {
		console.error(error);

		return resultFail('Failed to parse recipients CSV file');
	}
};

const countPaidOrConfirmedPayouts = (payouts: { status: PayoutStatus }[]): Result<number> => {
	try {
		return resultOk(
			payouts.filter(({ status }) => status === PayoutStatus.paid || status === PayoutStatus.confirmed).length,
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not count paid or confirmed payouts');
	}
};

const getExpectedPayoutIntervals = (programDurationInMonths: number, payoutInterval: PayoutInterval): Result<number> => {
	try {
		if (payoutInterval === PayoutInterval.quarterly) {
			return resultOk(Math.ceil(programDurationInMonths / 3));
		}
		if (payoutInterval === PayoutInterval.yearly) {
			return resultOk(Math.ceil(programDurationInMonths / 12));
		}

		return resultOk(programDurationInMonths);
	} catch (error) {
		console.error(error);

		return resultFail('Could not calculate expected intervals');
	}
};

const getRecipientLifecycleStatusFromExpectedIntervals = (
	input: RecipientLifecycleStatusFromExpectedIntervalsInput,
): Result<RecipientLifecycleStatus> => {
	try {
		if (input.interruptedAt !== null && input.interruptedAt <= input.nowDate) {
			return resultOk('interrupted');
		}
		if (input.suspendedAt !== null && input.suspendedAt <= input.nowDate) {
			return resultOk('suspended');
		}
		if (input.startDate === null || input.startDate >= input.nowDate) {
			return resultOk('future');
		}
		if (input.paidOrConfirmedCount >= input.expectedIntervals) {
			return resultOk('completed');
		}

		return resultOk('active');
	} catch (error) {
		console.error(error);

		return resultFail('Could not determine recipient lifecycle status');
	}
};

const getRecipientLifecycleStatus = (input: RecipientLifecycleStatusInput): Result<RecipientLifecycleStatus> => {
	try {
		const intervalsResult = getExpectedPayoutIntervals(input.programDurationInMonths, input.payoutInterval);
		if (!intervalsResult.success) {
			return resultFail(intervalsResult.error);
		}

		return getRecipientLifecycleStatusFromExpectedIntervals({
			startDate: input.startDate,
			suspendedAt: input.suspendedAt,
			interruptedAt: input.interruptedAt,
			paidOrConfirmedCount: input.paidOrConfirmedCount,
			expectedIntervals: intervalsResult.data,
			nowDate: input.nowDate,
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not determine recipient lifecycle status');
	}
};

const isRecipientEligibleForPayout = (input: RecipientLifecycleStatusInput): Result<boolean> => {
	try {
		const statusResult = getRecipientLifecycleStatus(input);

		return statusResult.success ? resultOk(statusResult.data === 'active') : resultFail(statusResult.error);
	} catch (error) {
		console.error(error);

		return resultFail('Could not determine recipient payout eligibility');
	}
};

export const getUnassignedRecipientCountries = async (): Promise<Result<UnassignedRecipientCountry[]>> => {
	try {
		const recipients = await recipientRepository.findUnassignedRecipientCountries();

		return resultOk(
			recipients.map((recipient) => ({
				contactCountry: recipient.contact?.address?.country ?? null,
				localPartnerCountry: recipient.localPartner?.contact?.address?.country ?? null,
			})),
		);
	} catch (error) {
		console.error('Could not fetch unassigned recipient countries', { error });

		return resultFail('Could not fetch unassigned recipient countries');
	}
};

export const countRecipientsForProgramsAndLocalPartners = async (
	programIds: string[],
	localPartnerIds: string[],
): Promise<Result<number>> => {
	try {
		return resultOk(await recipientRepository.countRecipientsForProgramsAndLocalPartners(programIds, localPartnerIds));
	} catch (error) {
		console.error('Could not count recipients for programs and local partners', {
			error,
		});

		return resultFail('Could not count recipients');
	}
};

export const countCandidatesForLocalPartners = async (localPartnerIds: string[]): Promise<Result<number>> => {
	try {
		return resultOk(await recipientRepository.countCandidatesForLocalPartners(localPartnerIds));
	} catch (error) {
		console.error('Could not count candidates for local partners', { error });

		return resultFail('Could not count candidates');
	}
};

export const countCandidatesForCountry = async (countryCode: CountryCode): Promise<Result<number>> => {
	try {
		return resultOk(await recipientRepository.countCandidatesForCountry(countryCode));
	} catch (error) {
		console.error('Could not count candidates for country', { countryCode, error });

		return resultFail('Could not count candidates');
	}
};

export const getRecipientStatusBreakdown = async (
	scope: RecipientStatusBreakdownScope,
): Promise<Result<RecipientStatusBreakdown>> => {
	try {
		const recipients = await recipientRepository.findRecipientsForStatusBreakdown(scope);
		const nowDate = now();
		const newSince = subDays(nowDate, 30);
		const breakdown: RecipientStatusBreakdown = {
			activeCount: 0,
			formerCount: 0,
			suspendedCount: 0,
			newCount: 0,
			waitlistedCount: 0,
			totalCount: 0,
		};

		for (const recipient of recipients) {
			if (!recipient.program) {
				continue;
			}
			const statusResult = getRecipientLifecycleStatus({
				startDate: recipient.startDate,
				suspendedAt: recipient.suspendedAt,
				interruptedAt: recipient.interruptedAt,
				paidOrConfirmedCount: recipient._count.payouts,
				programDurationInMonths: recipient.program.programDurationInMonths,
				payoutInterval: recipient.program.payoutInterval,
				nowDate,
			});
			if (!statusResult.success) {
				return resultFail(statusResult.error);
			}

			if (statusResult.data === 'active') {
				breakdown.activeCount++;
			} else if (statusResult.data === 'completed' || statusResult.data === 'interrupted') {
				breakdown.formerCount++;
			} else if (statusResult.data === 'suspended') {
				breakdown.suspendedCount++;
			} else {
				breakdown.waitlistedCount++;
			}

			const firstPayoutAt = recipient.payouts[0]?.paymentAt;
			if (firstPayoutAt && firstPayoutAt >= newSince && firstPayoutAt <= nowDate) {
				breakdown.newCount++;
			}
		}
		breakdown.totalCount = breakdown.activeCount + breakdown.formerCount + breakdown.suspendedCount;

		return resultOk(breakdown);
	} catch (error) {
		console.error('Could not load recipient status breakdown', { scope, error });

		return resultFail('Could not load recipient status breakdown');
	}
};

export const recipientStatusService = {
	countPaidOrConfirmedPayouts,
	getExpectedIntervals: getExpectedPayoutIntervals,
	getRecipientLifecycleStatus,
	getRecipientLifecycleStatusFromExpectedIntervals,
	isRecipientEligibleForPayout,
};

const getActorAccessiblePrograms = async (session: Session): Promise<Result<AccessibleProgram[]>> =>
	session.type === 'user' ? getAccessiblePrograms(session.id) : resultOk([]);

const synchronizeFirebasePaymentPhone = async (
	previousPhone: string | null,
	nextPhone: string | null,
): Promise<Result<FirebaseCompensation | null>> => {
	if (!previousPhone && !nextPhone) {
		return resultOk(null);
	}
	if (!previousPhone && nextPhone) {
		const result = await createFirebaseUserByPhoneNumber(nextPhone);
		if (!result.success) {
			console.error('Could not create Firebase user for recipient payment phone', { error: result.error });

			return resultFail('Could not create recipient authentication user');
		}

		return resultOk({ kind: 'added', nextPhone });
	}
	if (previousPhone && !nextPhone) {
		const result = await deleteFirebaseUserByPhoneNumberIfExists(previousPhone);
		if (!result.success) {
			console.error('Could not delete Firebase user for recipient payment phone', { error: result.error });

			return resultFail('Could not delete recipient authentication user');
		}

		return resultOk({ kind: 'removed', previousPhone });
	}
	if (previousPhone && nextPhone && previousPhone !== nextPhone) {
		const result = await updateFirebaseUserByPhoneNumber(previousPhone, nextPhone);
		if (!result.success) {
			console.error('Could not update Firebase user for recipient payment phone', { error: result.error });

			return resultFail('Could not update recipient authentication user');
		}

		return resultOk({ kind: 'changed', previousPhone, nextPhone });
	}

	return resultOk(null);
};

const compensateFirebaseChange = async (compensation: FirebaseCompensation): Promise<void> => {
	if (compensation.kind === 'added') {
		await deleteFirebaseUserByPhoneNumberIfExists(compensation.nextPhone);
	}
	if (compensation.kind === 'removed') {
		await createFirebaseUserByPhoneNumber(compensation.previousPhone);
	}
	if (compensation.kind === 'changed') {
		await updateFirebaseUserByPhoneNumber(compensation.nextPhone, compensation.previousPhone);
	}
};

const compensateFailedRecipientCreation = async (audit: AuditContext, recipientId: string): Promise<void> => {
	try {
		await recipientWriteRepository.deleteRecipient(
			{ ...audit, metadata: { ...audit.metadata, reason: 'authentication-user-creation-failed' } },
			recipientId,
		);
	} catch (error) {
		console.error('Failed to compensate recipient creation', { recipientId, error });
	}
};

const getPaginatedTableViewForPrograms = async (
	programs: AccessibleProgram[],
	query: RecipientTableQuery,
): Promise<Result<RecipientPaginatedTableView>> => {
	const permission = getTablePermission(programs);
	const programFilterOptions = getProgramFilterOptions(programs);
	if (programs.length === 0) {
		return resultOk({ tableRows: [], totalCount: 0, permission, programFilterOptions, localPartnerFilterOptions: [] });
	}

	const programIds = programs.map(({ programId }) => programId);
	const requestedLocalPartnerId = normalizeOptionalFilter(query.localPartnerId);
	// Unknown or inaccessible local partners are ignored, so the filter never hides rows behind an invisible value
	const localPartnerOptionResult = requestedLocalPartnerId
		? await getLocalPartnerFilterOption(requestedLocalPartnerId, programIds)
		: resultOk(null);
	if (!localPartnerOptionResult.success) {
		return resultFail(localPartnerOptionResult.error);
	}
	const localPartnerOption = localPartnerOptionResult.data;
	const localPartnerFilterOptions = localPartnerOption ? [localPartnerOption] : [];
	if (requestedLocalPartnerId && !localPartnerOption) {
		return resultOk({ tableRows: [], totalCount: 0, permission, programFilterOptions, localPartnerFilterOptions });
	}
	const selectedProgramId = normalizeOptionalFilter(query.programId);
	if (selectedProgramId && !programIds.includes(selectedProgramId)) {
		return resultOk({ tableRows: [], totalCount: 0, permission, programFilterOptions, localPartnerFilterOptions });
	}

	const selectedStatus = parseRecipientStatusFilter(query.recipientStatus);
	const shouldProcessRows =
		query.sortBy === 'status' ||
		query.sortBy === 'paymentCode' ||
		query.sortBy === 'payoutsProgressPercent' ||
		Boolean(selectedStatus);
	const { recipients, totalCount } = await recipientRepository.findRecipientTableSource({
		programIds,
		localPartnerId: localPartnerOption?.id,
		query,
		canSearchPrivateFields: permission === ProgramPermission.operator,
		// Gender is masked in programs without operator access, and the row order would reveal it.
		canSortByGender: programs
			.filter(({ programId }) => !selectedProgramId || programId === selectedProgramId)
			.every(({ programId }) => hasOperatorAccess(programs, programId)),
		paginate: !shouldProcessRows,
	});

	let tableRows = mapRecipientTableRows(recipients, programs, true, now());
	tableRows = processRecipientRows(tableRows, query, selectedStatus);
	const skip = (query.page - 1) * query.pageSize;

	return resultOk({
		tableRows: shouldProcessRows ? tableRows.slice(skip, skip + query.pageSize) : tableRows,
		totalCount: shouldProcessRows ? tableRows.length : totalCount,
		permission,
		programFilterOptions,
		localPartnerFilterOptions,
	});
};

const mapRecipientTableRows = (
	recipients: RecipientTableSource,
	programs: AccessibleProgram[],
	showLocalPartnerName: boolean,
	nowDate: Date,
	fixedPermission?: ProgramPermission,
	useProgramPermissions = true,
): RecipientTableViewRow[] =>
	recipients.map((recipient) => {
		const permission =
			fixedPermission ??
			(useProgramPermissions ? getProgramPermission(programs, recipient.program?.id ?? null) : ProgramPermission.operator);
		const payoutsReceived = recipient.payouts.length;
		const payoutsTotal = recipient.program?.programDurationInMonths ?? 0;
		const paidCountResult = countPaidOrConfirmedPayouts(recipient.payouts);
		const statusResult = recipient.program
			? getRecipientLifecycleStatus({
					startDate: recipient.startDate,
					suspendedAt: recipient.suspendedAt,
					interruptedAt: recipient.interruptedAt,
					paidOrConfirmedCount: paidCountResult.success ? paidCountResult.data : 0,
					programDurationInMonths: recipient.program.programDurationInMonths,
					payoutInterval: recipient.program.payoutInterval,
					nowDate,
				})
			: resultOk<RecipientLifecycleStatus>('future');

		return {
			id: recipient.id,
			firebaseAuthUserId: recipient.localPartner?.account?.firebaseAuthUserId ?? '',
			country: recipient.contact?.address?.country ?? recipient.localPartner?.contact?.address?.country ?? null,
			firstName: permission === ProgramPermission.operator ? (recipient.contact?.firstName ?? '') : OBFUSCATED_SENTINEL,
			lastName: permission === ProgramPermission.operator ? (recipient.contact?.lastName ?? '') : '',
			paymentCode:
				permission === ProgramPermission.operator ? (recipient.paymentInformation?.code ?? null) : OBFUSCATED_SENTINEL,
			dateOfBirth:
				permission === ProgramPermission.operator ? (recipient.contact?.dateOfBirth ?? null) : OBFUSCATED_SENTINEL,
			gender: permission === ProgramPermission.operator ? (recipient.contact?.gender ?? null) : null,
			startDate: recipient.startDate,
			localPartnerName: showLocalPartnerName ? (recipient.localPartner?.name ?? null) : null,
			suspendedAt: recipient.suspendedAt,
			suspensionReason: recipient.suspensionReason,
			interruptedAt: recipient.interruptedAt,
			programId: recipient.program?.id ?? null,
			programName: recipient.program?.name ?? null,
			payoutsReceived,
			payoutsTotal,
			payoutsProgressPercent: payoutsTotal > 0 ? Math.round((payoutsReceived / payoutsTotal) * 100) : 0,
			createdAt: recipient.createdAt,
			status: statusResult.success ? statusResult.data : 'future',
		};
	});

const mapPublicRecipientTableRows = (recipients: PublicRecipientTableSource, nowDate: Date): PublicRecipientTableViewRow[] =>
	recipients.map((recipient) => {
		const payoutsTotal = recipient.program?.programDurationInMonths ?? 0;
		const paidCountResult = countPaidOrConfirmedPayouts(recipient.payouts);
		const statusResult = recipient.program
			? getRecipientLifecycleStatus({
					startDate: recipient.startDate,
					suspendedAt: recipient.suspendedAt,
					interruptedAt: recipient.interruptedAt,
					paidOrConfirmedCount: paidCountResult.success ? paidCountResult.data : 0,
					programDurationInMonths: recipient.program.programDurationInMonths,
					payoutInterval: recipient.program.payoutInterval,
					nowDate,
				})
			: resultOk<RecipientLifecycleStatus>('future');

		return {
			country: recipient.contact?.address?.country ?? recipient.localPartner?.contact?.address?.country ?? null,
			firstName: OBFUSCATED_SENTINEL,
			lastName: '',
			dateOfBirth: OBFUSCATED_SENTINEL,
			startDate: recipient.startDate,
			localPartnerName: recipient.localPartner?.name ?? null,
			payoutsProgressPercent: payoutsTotal > 0 ? Math.round((recipient.payouts.length / payoutsTotal) * 100) : 0,
			createdAt: recipient.createdAt,
			status: statusResult.success ? statusResult.data : 'future',
		};
	});

const processRecipientRows = (
	rows: RecipientTableViewRow[],
	query: RecipientTableQuery,
	status: RecipientLifecycleStatus | undefined,
): RecipientTableViewRow[] => {
	const filteredRows = status ? rows.filter((row) => row.status === status) : rows;
	const direction = query.sortDirection === 'asc' ? 1 : -1;

	if (query.sortBy === 'status') {
		return [...filteredRows].sort((left, right) => {
			const statusDifference = (getRecipientStatusRank(left.status) - getRecipientStatusRank(right.status)) * direction;
			if (statusDifference !== 0) {
				return statusDifference;
			}

			const firstNameDifference = left.firstName.localeCompare(right.firstName) * direction;

			return firstNameDifference !== 0 ? firstNameDifference : left.lastName.localeCompare(right.lastName) * direction;
		});
	}

	if (query.sortBy === 'payoutsProgressPercent') {
		return [...filteredRows].sort((left, right) => (left.payoutsProgressPercent - right.payoutsProgressPercent) * direction);
	}

	if (query.sortBy === 'paymentCode') {
		return [...filteredRows].sort(
			(left, right) =>
				(left.paymentCode ?? '').localeCompare(right.paymentCode ?? '', undefined, { numeric: true, sensitivity: 'base' }) *
				direction,
		);
	}

	return filteredRows;
};

const mapCsvRowToRecipient = (rowNumber: number, row: Record<string, string>): Result<CreateRecipientInput> => {
	if (!row.firstName || !row.lastName) {
		console.warn('Recipient CSV row is missing a name', { rowNumber });

		return resultFail('Recipient first name and last name are required');
	}
	if (!row.programId) {
		console.warn('Recipient CSV row is missing a program', { rowNumber });

		return resultFail('Recipient program is required');
	}
	if (!row.localPartnerId) {
		console.warn('Recipient CSV row is missing a local partner', { rowNumber });

		return resultFail('Recipient local partner is required');
	}

	const optionalFieldsResult = parseCsvOptionalFields(rowNumber, row);
	if (!optionalFieldsResult.success) {
		return resultFail(optionalFieldsResult.error);
	}

	return resultOk({
		startDate: null,
		suspendedAt: null,
		suspensionReason: null,
		interrupted: false,
		interruptionComment: null,
		successorName: null,
		termsAccepted: false,
		programId: row.programId,
		localPartnerId: row.localPartnerId,
		paymentInformation: {
			mobileMoneyProviderId: undefined,
			code: optionalFieldsResult.data.paymentInformationCode,
			phone: optionalFieldsResult.data.paymentPhone,
		},
		contact: {
			firstName: row.firstName,
			lastName: row.lastName,
			callingName: null,
			email: null,
			gender: optionalFieldsResult.data.gender,
			language: null,
			dateOfBirth: optionalFieldsResult.data.dateOfBirth,
			profession: null,
			phone: optionalFieldsResult.data.contactPhone,
			hasWhatsApp: false,
			street: null,
			number: null,
			city: null,
			zip: null,
			country: null,
		},
	});
};

const createAppReviewRecipient = (phone: string): RecipientWithPaymentInfo => {
	const currentDate = now();

	return {
		id: 'app-review-recipient-tony',
		legacyFirestoreId: null,
		contactId: 'tony-stark-contact',
		startDate: new Date('1970-05-29T00:00:00.000Z'),
		suspendedAt: null,
		suspensionReason: null,
		interruptedAt: null,
		successorName: 'Pepper Potts',
		termsAccepted: true,
		paymentInformationId: 'stark-payment-info',
		programId: 'avengers-program',
		localPartnerId: 'stark-industries-partner',
		createdAt: currentDate,
		updatedAt: currentDate,
		localPartner: {
			id: 'stark-industries-partner',
			accountId: 'stark-industries-account',
			legacyFirestoreId: null,
			name: 'Stark Industries',
			slug: 'stark-industries',
			contactId: 'stark-industries-contact',
			createdAt: currentDate,
			updatedAt: currentDate,
			contact: {
				id: 'stark-industries-contact',
				firstName: 'Pepper',
				lastName: 'Potts',
				callingName: null,
				email: 'pepper@starkindustries.com',
				gender: Gender.female,
				language: 'en',
				dateOfBirth: null,
				profession: 'CEO',
				phoneId: 'stark-industries-phone',
				isInstitution: true,
				createdAt: currentDate,
				updatedAt: currentDate,
				phone: {
					id: 'stark-industries-phone',
					number: phone,
					hasWhatsApp: false,
					createdAt: currentDate,
					updatedAt: currentDate,
				},
			},
		},
		program: {
			id: 'avengers-program',
			name: 'Avengers Initiative',
			slug: 'avengers-initiative',
			amountOfRecipientsForStart: 6,
			coveredByReserves: false,
			programDurationInMonths: 60,
			payoutPerInterval: {
				toJSON: () => '500',
				toString: () => '500',
			},
			payoutInterval: PayoutInterval.monthly,
			targetProfiles: [],
			countryId: 'usa',
			country: { isoCode: 'US', currency: Currency.USD },
			createdAt: currentDate,
			updatedAt: currentDate,
		},
		contact: {
			id: 'tony-stark-contact',
			firstName: 'Tony',
			lastName: 'Stark',
			callingName: 'Iron Man',
			email: 'tony@starkindustries.com',
			gender: Gender.male,
			language: 'en',
			dateOfBirth: new Date('1970-05-29'),
			profession: 'Genius, billionaire, playboy, philanthropist',
			phoneId: 'tony-stark-phone',
			isInstitution: false,
			createdAt: currentDate,
			updatedAt: currentDate,
			phone: {
				id: 'tony-stark-phone',
				number: phone,
				hasWhatsApp: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		},
		paymentInformation: {
			id: 'stark-payment-info',
			code: 'IRONMAN',
			mobileMoneyProviderId: 'mobile-money-provider-id-1',
			mobileMoneyProvider: {
				id: 'mobile-money-provider-id-1',
				name: 'Orange Money',
				payoutProcess: null,
				parentId: null,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
			phoneId: 'ironman-payment-phone',
			createdAt: currentDate,
			updatedAt: currentDate,
			phone: {
				id: 'ironman-payment-phone',
				number: phone,
				hasWhatsApp: true,
				createdAt: currentDate,
				updatedAt: currentDate,
			},
		},
	};
};

const shouldBypassRecipientAuthentication = (phone: string): boolean => {
	const reviewPhone = process.env.APP_REVIEW_PHONE_NUMBER;

	return (
		process.env.APP_REVIEW_MODE_ENABLED === 'true' &&
		Boolean(reviewPhone) &&
		(phone === reviewPhone || `+${phone}` === reviewPhone)
	);
};

const maskPhoneNumber = (phone: string): string => `${phone.slice(0, 2)}****${phone.slice(-2)}`;

const getTablePermission = (programs: AccessibleProgram[]): ProgramPermission =>
	programs.some(({ permission }) => permission === ProgramPermission.operator)
		? ProgramPermission.operator
		: ProgramPermission.owner;

const getProgramPermission = (programs: AccessibleProgram[], programId: string | null): ProgramPermission =>
	programId && hasOperatorAccess(programs, programId) ? ProgramPermission.operator : ProgramPermission.owner;

const getProgramFilterOptions = (programs: AccessibleProgram[]): RecipientProgramFilterOption[] =>
	Array.from(
		new Map(programs.map(({ programId, programName }) => [programId, { id: programId, name: programName }])).values(),
	);

const parseRecipientStatusFilter = (status: string | undefined): RecipientLifecycleStatus | undefined =>
	status === 'future' || status === 'active' || status === 'suspended' || status === 'interrupted' || status === 'completed'
		? status
		: undefined;

const getRecipientStatusRank = (status: RecipientLifecycleStatus): number => {
	switch (status) {
		case 'future':
			return 0;
		case 'active':
			return 1;
		case 'suspended':
			return 2;
		case 'interrupted':
			return 3;
		case 'completed':
			return 4;
	}
};

const normalizeOptionalFilter = (value: string | undefined): string | undefined => {
	const normalizedValue = value?.trim();
	if (!normalizedValue) {
		return undefined;
	}

	return normalizedValue;
};

const formatCsvDate = (value: Date | null | undefined): string => (value ? value.toISOString() : '');

const PUBLIC_RECIPIENTS_MAX_ROWS = 1000;

const CSV_HEADERS = [
	'id',
	'createdAt',
	'updatedAt',
	'programId',
	'programName',
	'localPartnerId',
	'localPartnerName',
	'startDate',
	'suspendedAt',
	'suspensionReason',
	'interruptedAt',
	'interruptionComment',
	'successorName',
	'termsAccepted',
	'contactId',
	'contactFirstName',
	'contactLastName',
	'contactCallingName',
	'contactEmail',
	'contactGender',
	'contactLanguage',
	'contactDateOfBirth',
	'contactProfession',
	'contactPhone',
	'contactAddressStreet',
	'contactAddressNumber',
	'contactAddressZip',
	'contactAddressCity',
	'contactAddressCountry',
	'paymentInformationId',
	'paymentMobileMoneyProviderId',
	'paymentMobileMoneyProviderName',
	'paymentCode',
	'paymentPhone',
];

export type RecipientWriteResult = Awaited<ReturnType<typeof recipientWriteRepository.updateRecipient>>;

type RecipientTableSource = Awaited<ReturnType<typeof recipientRepository.findRecipientTableSource>>['recipients'];

type PublicRecipientTableSource = Awaited<
	ReturnType<typeof recipientRepository.findPublicRecipientTableSource>
>['recipients'];

type RecipientUpdateUniquenessContext = {
	existingContactId: string;
	existingEmail: string | null;
	existingContactPhoneId: string | null;
	existingContactPhoneNumber: string | null;
	existingPaymentInformationId: string | null;
	existingPaymentCode: string | null;
	existingPaymentPhoneId: string | null;
	existingPaymentPhoneNumber: string | null;
};

type FirebaseCompensation =
	| { kind: 'added'; nextPhone: string }
	| { kind: 'removed'; previousPhone: string }
	| { kind: 'changed'; previousPhone: string; nextPhone: string };
