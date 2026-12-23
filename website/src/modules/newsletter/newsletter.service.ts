import {
	searchSendgridNewsletterContact,
	upsertSendgridNewsletterSubscription,
} from '@/integrations/sendgrid/sendgrid-subscription.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { enrollInSequence } from '@/modules/mail/mail-sequences.service';
import { toNewsletterLanguage, type SubscribeToNewsletterInput } from './newsletter.schemas';
import type { NewsletterContact, NewsletterSubscriber } from './newsletter.types';

export { toNewsletterLanguage };

export const getActiveNewsletterSubscription = async (email: string | null): Promise<Result<NewsletterContact | null>> => {
	if (!email) {
		return resultFail('Email missing in contributor');
	}

	return searchSendgridNewsletterContact(email);
};

export const subscribeToNewsletter = async (
	input: SubscribeToNewsletterInput,
	// A caller that knows a donation follows leaves the welcome to the donor series.
	options: { welcome: boolean } = { welcome: true },
): Promise<Result<void>> => {
	const result = await upsertSendgridNewsletterSubscription({
		...input,
		status: 'subscribed',
	});
	if (!result.success) {
		return resultFail(result.error);
	}

	if (result.data.isNewContact && options.welcome) {
		const enrollResult = await enrollInSequence('newsletter-welcome', {
			email: input.email,
			language: input.language,
			firstName: input.firstname ?? null,
		});
		// The subscription itself worked, so a welcome series that could not be planned does not fail the signup.
		if (!enrollResult.success) {
			console.error('Could not plan the newsletter welcome series', { error: enrollResult.error });
		}
	}

	return resultOk(undefined);
};

export const unsubscribeFromNewsletter = async (subscriber: NewsletterSubscriber): Promise<Result<void>> => {
	if (!subscriber.email) {
		return resultFail('Email missing contributor');
	}

	const result = await upsertSendgridNewsletterSubscription({
		firstname: subscriber.firstName ?? '',
		lastname: subscriber.lastName ?? '',
		email: subscriber.email,
		language: toNewsletterLanguage(subscriber.language, 'de'),
		country: subscriber.country ?? 'CH',
		status: 'unsubscribed',
	});
	if (!result.success) {
		return resultFail(result.error);
	}

	return resultOk(undefined);
};
