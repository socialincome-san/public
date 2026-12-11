import { resultFail, resultOk } from '@/lib/result';

const mockSearchSendgridNewsletterContact = jest.fn();
const mockUpsertSendgridNewsletterSubscription = jest.fn();
const mockEnrollInSequence = jest.fn();

jest.mock('@/integrations/sendgrid/sendgrid-subscription.integration', () => ({
	searchSendgridNewsletterContact: mockSearchSendgridNewsletterContact,
	upsertSendgridNewsletterSubscription: mockUpsertSendgridNewsletterSubscription,
}));

jest.mock('@/modules/mail/mail-sequences.service', () => ({
	enrollInSequence: mockEnrollInSequence,
}));

import { getActiveNewsletterSubscription, subscribeToNewsletter, unsubscribeFromNewsletter } from './newsletter.service';

describe('newsletter service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultOk({ isNewContact: false }));
		mockEnrollInSequence.mockResolvedValue(resultOk({ scheduled: 4 }));
	});

	describe('welcome series', () => {
		const signup = { email: 'ada@example.com', language: 'fr', firstname: 'Ada' } as const;

		test('starts for a contact that is new in SendGrid', async () => {
			mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultOk({ isNewContact: true }));

			await expect(subscribeToNewsletter(signup)).resolves.toEqual(resultOk(undefined));
			expect(mockEnrollInSequence).toHaveBeenCalledWith('newsletter-welcome', {
				email: 'ada@example.com',
				language: 'fr',
				firstName: 'Ada',
			});
		});

		test('starts without a first name when the signup has none', async () => {
			mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultOk({ isNewContact: true }));

			await subscribeToNewsletter({ email: 'ada@example.com', language: 'en' });

			expect(mockEnrollInSequence).toHaveBeenCalledWith('newsletter-welcome', {
				email: 'ada@example.com',
				language: 'en',
				firstName: null,
			});
		});

		test('does not start again for a contact SendGrid already knows', async () => {
			await subscribeToNewsletter(signup);

			expect(mockEnrollInSequence).not.toHaveBeenCalled();
		});

		test('does not start when the caller leaves the welcome to the donor series', async () => {
			mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultOk({ isNewContact: true }));

			await subscribeToNewsletter(signup, { welcome: false });

			expect(mockEnrollInSequence).not.toHaveBeenCalled();
		});

		test('does not fail the signup when the series cannot be planned', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultOk({ isNewContact: true }));
			mockEnrollInSequence.mockResolvedValue(resultFail('Could not enroll in sequence'));

			await expect(subscribeToNewsletter(signup)).resolves.toEqual(resultOk(undefined));
		});

		test('does not start when the subscription failed', async () => {
			mockUpsertSendgridNewsletterSubscription.mockResolvedValue(resultFail('Could not update newsletter subscription'));

			await expect(subscribeToNewsletter(signup)).resolves.toEqual(resultFail('Could not update newsletter subscription'));
			expect(mockEnrollInSequence).not.toHaveBeenCalled();
		});
	});

	test('requires an email to read the active subscription', async () => {
		await expect(getActiveNewsletterSubscription(null)).resolves.toEqual(resultFail('Email missing in contributor'));
	});

	test('returns the active newsletter contact', async () => {
		mockSearchSendgridNewsletterContact.mockResolvedValue(resultOk({ email: 'ada@example.com', status: 'subscribed' }));

		await expect(getActiveNewsletterSubscription('ada@example.com')).resolves.toEqual(
			resultOk({ email: 'ada@example.com', status: 'subscribed' }),
		);
	});

	test('subscribes a contact through SendGrid', async () => {
		await expect(
			subscribeToNewsletter({
				email: 'ada@example.com',
				language: 'en',
				firstname: 'Ada',
			}),
		).resolves.toEqual(resultOk(undefined));
		expect(mockUpsertSendgridNewsletterSubscription).toHaveBeenCalledWith({
			email: 'ada@example.com',
			language: 'en',
			firstname: 'Ada',
			status: 'subscribed',
		});
	});

	test('passes the campaign ID through to SendGrid', async () => {
		await subscribeToNewsletter({
			email: 'ada@example.com',
			language: 'en',
			campaignId: 'campaign-123',
		});

		expect(mockUpsertSendgridNewsletterSubscription).toHaveBeenCalledWith({
			email: 'ada@example.com',
			language: 'en',
			campaignId: 'campaign-123',
			status: 'subscribed',
		});
	});

	test('unsubscribes a contributor and defaults missing language and country', async () => {
		await expect(
			unsubscribeFromNewsletter({
				email: 'ada@example.com',
				firstName: 'Ada',
				lastName: 'Lovelace',
			}),
		).resolves.toEqual(resultOk(undefined));
		expect(mockUpsertSendgridNewsletterSubscription).toHaveBeenCalledWith({
			firstname: 'Ada',
			lastname: 'Lovelace',
			email: 'ada@example.com',
			language: 'de',
			country: 'CH',
			status: 'unsubscribed',
		});
	});
});
