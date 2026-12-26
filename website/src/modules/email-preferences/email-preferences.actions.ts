'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { emailPreferenceChangeSchema } from './email-preferences.schemas';
import { changeEmailPreference } from './email-preferences.service';
import { JUST_SUBSCRIBED_COOKIE_NAME, type EmailPreferenceChange } from './email-preferences.types';

const FIVE_MINUTES_IN_SECONDS = 60 * 5;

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
	if (result.success) {
		await rememberSubscription(parsedInput.data, sessionResult.data.id);
	}
	revalidatePath('/[lang]/[currency]/dashboard/email-preferences', 'page');

	return result;
};

const rememberSubscription = async (change: EmailPreferenceChange, contributorId: string) => {
	if (change === 'subscribe-newsletter') {
		(await cookies()).set({
			name: JUST_SUBSCRIBED_COOKIE_NAME,
			value: contributorId,
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			path: '/',
			maxAge: FIVE_MINUTES_IN_SECONDS,
		});
	}
	if (change === 'unsubscribe-newsletter' || change === 'unsubscribe-all') {
		(await cookies()).delete(JUST_SUBSCRIBED_COOKIE_NAME);
	}
};
