'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import { revalidatePath } from 'next/cache';
import { emailPreferenceChangeSchema } from './email-preferences.schemas';
import { changeEmailPreference } from './email-preferences.service';

export const changeEmailPreferenceAction = async (input: unknown): Promise<Result<void>> => {
	const sessionResult = await getSessionByType('contributor');
	if (!sessionResult.success) {
		return sessionResult;
	}
	const parsedInput = emailPreferenceChangeSchema.safeParse(input);
	if (!parsedInput.success) {
		return resultFail('Invalid input.');
	}

	const result = await changeEmailPreference(sessionResult.data, parsedInput.data);
	revalidatePath('/[lang]/[currency]/dashboard/email-preferences', 'page');

	return result;
};
