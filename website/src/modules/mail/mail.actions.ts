'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import { sendTestEmail } from './mail-catalog.service';
import { sendTestEmailSchema } from './mail.schemas';

export const sendTestEmailAction = async (input: unknown): Promise<Result<void>> => {
	const sessionResult = await getSessionByType('user');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const parsed = sendTestEmailSchema.safeParse(input);
	if (!parsed.success) {
		return resultFail('Invalid input.');
	}

	return sendTestEmail(sessionResult.data.id, parsed.data);
};
