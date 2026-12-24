'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import { revalidatePath } from 'next/cache';
import { addRecipientReviewNote, getRecipientReview } from './recipient-review.service';
import { recipientIdSchema, recipientReviewNoteSchema } from './recipient.schemas';
import type { RecipientReview } from './recipient.types';

export const getRecipientReviewAction = async (recipientId: unknown): Promise<Result<RecipientReview>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const recipientIdResult = recipientIdSchema.safeParse(recipientId);
	if (!recipientIdResult.success) {
		return resultFail('Recipient id is required.');
	}

	return getRecipientReview(sessionResult.data, recipientIdResult.data);
};

export const addRecipientReviewNoteAction = async (input: unknown): Promise<Result<RecipientReview | null>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const inputResult = recipientReviewNoteSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}

	const result = await addRecipientReviewNote(sessionResult.data, inputResult.data);
	if (result.success) {
		revalidatePath('/portal/monitoring/needs-attention');
	}

	return result;
};
