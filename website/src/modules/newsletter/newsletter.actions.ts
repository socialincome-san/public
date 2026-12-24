'use server';

import { resultFail, type Result } from '@/lib/result';
import { subscribeToNewsletterSchema } from './newsletter.schemas';
import { subscribeToNewsletter } from './newsletter.service';

export const subscribeToNewsletterAction = async (input: unknown): Promise<Result<void>> => {
	const parsed = subscribeToNewsletterSchema.safeParse(input);
	if (!parsed.success) {
		return resultFail('Invalid input.');
	}

	return subscribeToNewsletter(parsed.data);
};
