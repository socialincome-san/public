'use server';

import { resultFail, type Result } from '@/lib/result';
import type { Session } from '@/modules/auth/auth.types';
import { getSessionByType } from '@/modules/auth/session.service';
import type {
	BulkRecipientUpdateResult,
	PublicRecipientTableView,
	RecipientFormOptions,
	RecipientPaginatedTableView,
	RecipientPayload,
	RecipientStatusBreakdown,
} from '@/modules/recipients/recipient.types';
import { revalidatePath } from 'next/cache';
import { getRecipientStatusBreakdown } from './recipient.cache';
import {
	bulkUpdateRecipientGenderSchema,
	bulkUpdateRecipientStartDateSchema,
	publicRecipientProgramIdSchema,
	recipientCreateSchema,
	recipientCsvFileSchema,
	recipientIdSchema,
	recipientSessionTypeSchema,
	recipientStatusBreakdownScopeSchema,
	recipientTableQuerySchema,
	recipientUpdateSchema,
	type BulkRecipientGenderUpdate,
	type BulkRecipientStartDateUpdate,
} from './recipient.schemas';
import {
	bulkUpdateRecipientGenders,
	bulkUpdateRecipientStartDates,
	createRecipient,
	deleteRecipient,
	exportRecipientsCsv,
	getPaginatedRecipientTableView,
	getPublicRecipientsTableView,
	getRecipientById,
	getRecipientFormOptions,
	importRecipientsCsv,
	removeRecipientFromProgram,
	updateRecipient,
	type RecipientWriteResult,
} from './recipient.service';

export const getRecipientTableViewAction = async (query: unknown): Promise<Result<RecipientPaginatedTableView>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const queryResult = recipientTableQuerySchema.safeParse(query);
	if (!queryResult.success) {
		return resultFail('Invalid table query.');
	}

	return getPaginatedRecipientTableView(sessionResult.data.id, queryResult.data);
};

export const createRecipientAction = async (
	input: unknown,
	sessionType: unknown = 'user',
): Promise<Result<RecipientWriteResult>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const inputResult = recipientCreateSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	const result = await createRecipient(sessionResult.data, inputResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const bulkUpdateRecipientStartDatesAction = async (
	input: unknown,
	sessionType: unknown = 'user',
): Promise<Result<BulkRecipientUpdateResult<BulkRecipientStartDateUpdate>>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const inputResult = bulkUpdateRecipientStartDateSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	const result = await bulkUpdateRecipientStartDates(sessionResult.data, inputResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const bulkUpdateRecipientGendersAction = async (
	input: unknown,
	sessionType: unknown = 'user',
): Promise<Result<BulkRecipientUpdateResult<BulkRecipientGenderUpdate>>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const inputResult = bulkUpdateRecipientGenderSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	const result = await bulkUpdateRecipientGenders(sessionResult.data, inputResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const updateRecipientAction = async (
	input: unknown,
	sessionType: unknown = 'user',
): Promise<Result<RecipientWriteResult>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const inputResult = recipientUpdateSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	const result = await updateRecipient(sessionResult.data, inputResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const removeRecipientFromProgramAction = async (
	recipientId: unknown,
	sessionType: unknown = 'user',
): Promise<Result<{ id: string }>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const recipientIdResult = recipientIdSchema.safeParse(recipientId);
	if (!recipientIdResult.success) {
		return resultFail('Recipient id is required.');
	}

	const result = await removeRecipientFromProgram(sessionResult.data, recipientIdResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const deleteRecipientAction = async (
	recipientId: unknown,
	sessionType: unknown = 'user',
): Promise<Result<{ id: string }>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const recipientIdResult = recipientIdSchema.safeParse(recipientId);
	if (!recipientIdResult.success) {
		return resultFail('Recipient id is required.');
	}

	const result = await deleteRecipient(sessionResult.data, recipientIdResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const getRecipientAction = async (
	recipientId: unknown,
	sessionType: unknown = 'user',
): Promise<Result<RecipientPayload>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const recipientIdResult = recipientIdSchema.safeParse(recipientId);
	if (!recipientIdResult.success) {
		return resultFail('Recipient id is required.');
	}

	return getRecipientById(sessionResult.data, recipientIdResult.data);
};

export const getRecipientOptionsAction = async (sessionType: unknown = 'user'): Promise<Result<RecipientFormOptions>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	return getRecipientFormOptions(sessionResult.data);
};

export const importRecipientsCsvAction = async (
	file: unknown,
	sessionType: unknown = 'user',
): Promise<Result<{ created: number }>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	const fileResult = recipientCsvFileSchema.safeParse(file);
	if (!fileResult.success) {
		return resultFail('Invalid CSV file');
	}

	const result = await importRecipientsCsv(sessionResult.data, fileResult.data);
	revalidateRecipientPaths(sessionResult.data.type);

	return result;
};

export const downloadRecipientsCsvAction = async (sessionType: unknown = 'user'): Promise<Result<string>> => {
	const sessionResult = await getRecipientActionSession(sessionType);
	if (!sessionResult.success) {
		return sessionResult;
	}

	return exportRecipientsCsv(sessionResult.data);
};

export const getPublicRecipientsTableAction = async (programId: unknown): Promise<Result<PublicRecipientTableView>> => {
	const programIdResult = publicRecipientProgramIdSchema.safeParse(programId);
	if (!programIdResult.success) {
		return resultFail('Invalid program id');
	}

	return getPublicRecipientsTableView(programIdResult.data);
};

const getRecipientActionSession = async (sessionType: unknown) => {
	const sessionTypeResult = recipientSessionTypeSchema.safeParse(sessionType);
	if (!sessionTypeResult.success) {
		return resultFail('Invalid session type');
	}

	return getSessionByType(sessionTypeResult.data);
};

const revalidateRecipientPaths = (sessionType: Session['type']): void => {
	if (sessionType === 'user') {
		revalidatePath('/portal/management/recipients');
		revalidatePath('/portal/programs/[programId]/recipients', 'page');
		revalidatePath('/portal/monitoring/upcoming-onboarding');
	}

	if (sessionType === 'local-partner') {
		revalidatePath('/partner-space/recipients');
	}
};

export const getRecipientStatusBreakdownAction = async (input: unknown): Promise<Result<RecipientStatusBreakdown>> => {
	const parsedInput = recipientStatusBreakdownScopeSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid recipient status breakdown scope.');
	}

	return getRecipientStatusBreakdown(parsedInput.data);
};
