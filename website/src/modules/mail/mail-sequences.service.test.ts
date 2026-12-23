const mockHasContributionsByEmail = jest.fn();
const mockHasContributionsByContactId = jest.fn();
const mockHasOtherSucceededContributions = jest.fn();
const mockSendScheduledNotification = jest.fn();
const mockSendSlackAlert = jest.fn();
const mockFindContactIdsByEmail = jest.fn();
const mockFindContactEmailAndLanguage = jest.fn();
const mockCreateScheduledSentEmails = jest.fn();
const mockFindDueSentEmails = jest.fn();
const mockUpdateSentEmailForRetry = jest.fn();
const mockUpdateSentEmailsToSkipped = jest.fn();
const mockUpdateStaleClaimsToFailed = jest.fn();
const mockFindGivenUpSentEmails = jest.fn();
const mockFindContactOfContributor = jest.fn();
const mockFindSentEmailsOfContributor = jest.fn();
const mockUpdateScheduledSentEmailsOfContributorToSkipped = jest.fn();
const mockUpdateUnsentEmailsToScheduled = jest.fn();

jest.mock('@/modules/contributions/contribution.service', () => ({
	hasContributionsByContactId: mockHasContributionsByContactId,
	hasContributionsByEmail: mockHasContributionsByEmail,
	hasOtherSucceededContributions: mockHasOtherSucceededContributions,
}));

jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: mockSendSlackAlert,
}));

jest.mock('./mail.service', () => ({
	sendScheduledNotification: mockSendScheduledNotification,
}));

jest.mock('./mail.repository', () => ({
	findContactIdsByEmail: mockFindContactIdsByEmail,
	findContactEmailAndLanguage: mockFindContactEmailAndLanguage,
	createScheduledSentEmails: mockCreateScheduledSentEmails,
	findDueSentEmails: mockFindDueSentEmails,
	updateSentEmailForRetry: mockUpdateSentEmailForRetry,
	updateSentEmailsToSkipped: mockUpdateSentEmailsToSkipped,
	updateStaleClaimsToFailed: mockUpdateStaleClaimsToFailed,
	findGivenUpSentEmails: mockFindGivenUpSentEmails,
	findContactOfContributor: mockFindContactOfContributor,
	findSentEmailsOfContributor: mockFindSentEmailsOfContributor,
	updateScheduledSentEmailsOfContributorToSkipped: mockUpdateScheduledSentEmailsOfContributorToSkipped,
	updateUnsentEmailsToScheduled: mockUpdateUnsentEmailsToScheduled,
}));

import {
	dispatchScheduledNotifications,
	enrollFirstTimeDonor,
	enrollInSequence,
	getContributorSequenceProgress,
	resumeContributorSequence,
	startContributorSequence,
	stopContributorSequence,
} from './mail-sequences.service';

const now = new Date('2026-12-10T12:00:00.000Z');
const minutesFromNow = (minutes: number) => new Date(now.getTime() + minutes * 60 * 1000);
const daysFromNow = (days: number) => minutesFromNow(days * 24 * 60);

const newsletterTypes = ['newsletter-welcome-1', 'newsletter-welcome-2', 'newsletter-welcome-3', 'newsletter-welcome-4'];
const donorTypes = ['donor-welcome-1', 'donor-welcome-2', 'donor-welcome-3', 'donor-welcome-4'];

const dueSentEmail = (overrides: Record<string, unknown> = {}) => ({
	id: 'email-1',
	type: 'newsletter-welcome-2',
	toEmail: 'lea@example.com',
	contactId: null,
	language: 'fr',
	data: { firstName: 'Lea' },
	attempts: 0,
	contact: null,
	...overrides,
});

describe('mail sequences service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.useFakeTimers().setSystemTime(now);
		process.env.WELCOME_SEQUENCES_ENABLED = 'true';
		mockHasContributionsByEmail.mockResolvedValue({ success: true, data: false });
		mockHasContributionsByContactId.mockResolvedValue({ success: true, data: false });
		mockSendScheduledNotification.mockResolvedValue({ success: true, data: 'sent' });
		mockFindContactIdsByEmail.mockResolvedValue([]);
		mockCreateScheduledSentEmails.mockResolvedValue({ count: 4 });
		mockFindDueSentEmails.mockResolvedValue([]);
		mockUpdateSentEmailForRetry.mockResolvedValue({ count: 1 });
		mockUpdateSentEmailsToSkipped.mockResolvedValue({ count: 1 });
		mockUpdateStaleClaimsToFailed.mockResolvedValue([]);
		mockFindGivenUpSentEmails.mockImplementation((ids: string[]) => Promise.resolve(ids.map((id) => ({ id }))));
	});

	afterEach(() => {
		jest.useRealTimers();
		delete process.env.WELCOME_SEQUENCES_ENABLED;
	});

	describe('enrollInSequence', () => {
		test.each([undefined, 'false', '1'])('plans nothing while WELCOME_SEQUENCES_ENABLED is %s', async (value) => {
			if (value === undefined) {
				delete process.env.WELCOME_SEQUENCES_ENABLED;
			} else {
				process.env.WELCOME_SEQUENCES_ENABLED = value;
			}

			await expect(
				enrollInSequence('newsletter-welcome', { email: 'lea@example.com', language: 'fr', firstName: 'Lea' }),
			).resolves.toEqual({ success: true, data: { scheduled: 0 } });

			expect(mockHasContributionsByEmail).not.toHaveBeenCalled();
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});

		test('plans the newsletter series on day 0, 4, 8 and 12 for a subscriber who has not donated', async () => {
			await expect(
				enrollInSequence('newsletter-welcome', { email: 'Lea@Example.com', language: 'fr', firstName: 'Lea' }),
			).resolves.toEqual({ success: true, data: { scheduled: 4 } });

			expect(mockHasContributionsByEmail).toHaveBeenCalledWith('Lea@Example.com', ['pending', 'succeeded']);
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				[0, 4, 8, 12].map((day, index) => ({
					toEmail: 'Lea@Example.com',
					fromEmail: 'aurelie@socialincome.org',
					language: 'fr',
					contactId: null,
					type: newsletterTypes[index],
					scheduledFor: daysFromNow(day),
					idempotencyKey: `sequence:${newsletterTypes[index]}:lea@example.com`,
					data: { firstName: 'Lea' },
				})),
			);
		});

		test('does not plan the newsletter series for someone with a pending or succeeded contribution', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: true, data: true });

			await expect(
				enrollInSequence('newsletter-welcome', { email: 'donor@example.com', language: 'en', firstName: null }),
			).resolves.toEqual({ success: true, data: { scheduled: 0 } });
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});

		test('links the contact that has the address', async () => {
			mockFindContactIdsByEmail.mockResolvedValue([{ id: 'contact-2' }]);

			await enrollInSequence('newsletter-welcome', { email: 'lea@example.com', language: 'en', firstName: null });

			expect(mockFindContactIdsByEmail).toHaveBeenCalledWith('lea@example.com', 2);
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				expect.arrayContaining([expect.objectContaining({ contactId: 'contact-2' })]),
			);
		});

		test('links no contact when two share the address in another case, and checks all of them by address', async () => {
			mockFindContactIdsByEmail.mockResolvedValue([{ id: 'contact-2' }, { id: 'contact-3' }]);

			await enrollInSequence('newsletter-welcome', { email: 'lea@example.com', language: 'en', firstName: null });

			expect(mockHasContributionsByContactId).not.toHaveBeenCalled();
			expect(mockHasContributionsByEmail).toHaveBeenCalledWith('lea@example.com', ['pending', 'succeeded']);
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				expect.arrayContaining([expect.objectContaining({ contactId: null })]),
			);
		});

		test('plans the donor series after 30 minutes and on day 2, 5 and 31 for a contributor, keyed by the contact', async () => {
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: true });
			mockFindContactEmailAndLanguage.mockResolvedValue({ email: 'donor@example.com', language: null });

			await expect(enrollInSequence('donor-welcome', { contactId: 'contact-1' })).resolves.toEqual({
				success: true,
				data: { scheduled: 4 },
			});

			expect(mockHasContributionsByContactId).toHaveBeenCalledWith('contact-1', ['succeeded']);
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				[minutesFromNow(30), daysFromNow(2), daysFromNow(5), daysFromNow(31)].map((scheduledFor, index) => ({
					toEmail: 'donor@example.com',
					fromEmail: 'aurelie@socialincome.org',
					language: null,
					contactId: 'contact-1',
					type: donorTypes[index],
					scheduledFor,
					idempotencyKey: `sequence:${donorTypes[index]}:contact:contact-1`,
					data: { firstName: null },
				})),
			);
		});

		test('reports nothing planned for someone who is already enrolled', async () => {
			mockCreateScheduledSentEmails.mockResolvedValue({ count: 0 });

			await expect(
				enrollInSequence('newsletter-welcome', { email: 'lea@example.com', language: 'en', firstName: null }),
			).resolves.toEqual({ success: true, data: { scheduled: 0 } });
		});

		test('returns an error for a contact without an email address', async () => {
			jest.spyOn(console, 'warn').mockImplementation(() => undefined);
			mockFindContactEmailAndLanguage.mockResolvedValue({ email: null, language: 'de' });

			await expect(enrollInSequence('donor-welcome', { contactId: 'contact-1' })).resolves.toEqual({
				success: false,
				error: 'Contact has no email address',
			});
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});

		test('returns an error when the contributions cannot be read', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: false, error: 'Could not count contributions' });

			await expect(
				enrollInSequence('newsletter-welcome', { email: 'lea@example.com', language: 'en', firstName: null }),
			).resolves.toEqual({ success: false, error: 'Could not count contributions' });
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});
	});

	describe('enrollFirstTimeDonor', () => {
		const contributor = { id: 'contributor-1', contactId: 'contact-1' };
		const contribution = { id: 'contribution-1' };

		beforeEach(() => {
			mockHasOtherSucceededContributions.mockResolvedValue({ success: true, data: false });
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: true });
			mockFindContactEmailAndLanguage.mockResolvedValue({ email: 'donor@example.com', language: 'de' });
		});

		test('plans the donor series after the first successful donation, leaving that donation out of the check', async () => {
			await expect(enrollFirstTimeDonor(contributor, contribution)).resolves.toEqual({
				success: true,
				data: { scheduled: 4 },
			});

			expect(mockHasOtherSucceededContributions).toHaveBeenCalledWith('contributor-1', 'contribution-1', daysFromNow(-14));
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				expect.arrayContaining([expect.objectContaining({ type: 'donor-welcome-1', contactId: 'contact-1' })]),
			);
		});

		test('plans nothing for someone who has donated before', async () => {
			mockHasOtherSucceededContributions.mockResolvedValue({ success: true, data: true });

			await expect(enrollFirstTimeDonor(contributor, contribution)).resolves.toEqual({
				success: true,
				data: { scheduled: 0 },
			});
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});

		test('returns an error when the earlier contributions cannot be read', async () => {
			mockHasOtherSucceededContributions.mockResolvedValue({ success: false, error: 'Could not count contributions' });

			await expect(enrollFirstTimeDonor(contributor, contribution)).resolves.toEqual({
				success: false,
				error: 'Could not count contributions',
			});
			expect(mockCreateScheduledSentEmails).not.toHaveBeenCalled();
		});
	});

	describe('contributor sequences', () => {
		const row = (type: string, status: string, overrides: Record<string, unknown> = {}) => ({
			id: `row-${type}`,
			type,
			status,
			scheduledFor: now,
			sentAt: daysFromNow(-60),
			attempts: 0,
			providerMessageId: null,
			...overrides,
		});

		beforeEach(() => {
			mockFindContactOfContributor.mockResolvedValue({ id: 'contact-1', email: 'lea@example.com' });
		});

		test('counts sent and pending emails of the series', async () => {
			mockFindSentEmailsOfContributor.mockResolvedValue([
				row('donor-welcome-1', 'opened'),
				row('donor-welcome-2', 'queued', { providerMessageId: 'message-1' }),
				row('donor-welcome-3', 'scheduled'),
				row('donor-welcome-4', 'failed'),
			]);

			await expect(getContributorSequenceProgress('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { enabled: true, total: 4, started: true, startable: false, sent: 2, pending: 2, resumable: 0 },
			});
			expect(mockFindSentEmailsOfContributor).toHaveBeenCalledWith('contributor-1', donorTypes);
		});

		test('tells emails that need a resume from those that are over', async () => {
			mockFindSentEmailsOfContributor.mockResolvedValue([
				row('donor-welcome-1', 'bounced'),
				row('donor-welcome-2', 'failed', { scheduledFor: null }),
				row('donor-welcome-3', 'failed', { attempts: 5 }),
				row('donor-welcome-4', 'skipped'),
			]);

			await expect(getContributorSequenceProgress('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { enabled: true, total: 4, started: true, startable: false, sent: 0, pending: 0, resumable: 2 },
			});
		});

		test.each([true, false])('can be started by someone who has donated: %s', async (hasDonated) => {
			mockFindSentEmailsOfContributor.mockResolvedValue([]);
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: hasDonated });

			const result = await getContributorSequenceProgress('donor-welcome', 'contributor-1');

			expect(result.success && result.data.startable).toBe(hasDonated);
			expect(mockHasContributionsByContactId).toHaveBeenCalledWith('contact-1', ['succeeded']);
		});

		test('reports a series nobody started and the switch that is off', async () => {
			delete process.env.WELCOME_SEQUENCES_ENABLED;
			mockFindSentEmailsOfContributor.mockResolvedValue([]);

			await expect(getContributorSequenceProgress('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { enabled: false, total: 4, started: false, startable: false, sent: 0, pending: 0, resumable: 0 },
			});
		});

		test('starts the series for the contact of the contributor', async () => {
			mockFindContactEmailAndLanguage.mockResolvedValue({ email: 'lea@example.com', language: 'fr' });
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: true });

			await expect(startContributorSequence('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { scheduled: 4 },
			});
			expect(mockCreateScheduledSentEmails).toHaveBeenCalledWith(
				donorTypes.map((type): unknown => expect.objectContaining({ idempotencyKey: `sequence:${type}:contact:contact-1` })),
			);
		});

		test('skips the emails of the series that are not sent yet', async () => {
			mockUpdateScheduledSentEmailsOfContributorToSkipped.mockResolvedValue({ count: 2 });

			await expect(stopContributorSequence('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: undefined,
			});
			expect(mockUpdateScheduledSentEmailsOfContributorToSkipped).toHaveBeenCalledWith(
				'contributor-1',
				donorTypes,
				'Stopped in the dashboard',
			);
		});

		test('reschedules the skipped emails from now with their gaps', async () => {
			mockFindSentEmailsOfContributor.mockResolvedValue([
				row('donor-welcome-1', 'sent'),
				row('donor-welcome-2', 'sent'),
				row('donor-welcome-3', 'skipped'),
				row('donor-welcome-4', 'skipped'),
			]);
			mockUpdateUnsentEmailsToScheduled.mockResolvedValue([{ count: 1 }, { count: 1 }]);

			await expect(resumeContributorSequence('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { scheduled: 2 },
			});
			expect(mockUpdateUnsentEmailsToScheduled).toHaveBeenCalledWith([
				{ id: 'row-donor-welcome-3', scheduledFor: now },
				{ id: 'row-donor-welcome-4', scheduledFor: daysFromNow(26) },
			]);
		});

		test('reschedules what an email link left scheduled, but no email whose delivery is unknown', async () => {
			mockFindSentEmailsOfContributor.mockResolvedValue([
				row('donor-welcome-1', 'failed', { scheduledFor: null }),
				row('donor-welcome-2', 'sent'),
				row('donor-welcome-3', 'scheduled', { scheduledFor: daysFromNow(1) }),
				row('donor-welcome-4', 'scheduled', { scheduledFor: daysFromNow(27) }),
			]);
			mockUpdateUnsentEmailsToScheduled.mockResolvedValue([{ count: 1 }, { count: 1 }]);

			await resumeContributorSequence('donor-welcome', 'contributor-1');

			expect(mockUpdateUnsentEmailsToScheduled).toHaveBeenCalledWith([
				{ id: 'row-donor-welcome-3', scheduledFor: now },
				{ id: 'row-donor-welcome-4', scheduledFor: daysFromNow(26) },
			]);
		});

		test.each([
			['sent yesterday', { status: 'sent', sentAt: daysFromNow(-1) }, 2],
			['being sent right now', { status: 'queued' }, 3],
		])('keeps the gap to an email %s', async (_case, second, days) => {
			mockFindSentEmailsOfContributor.mockResolvedValue([
				row('donor-welcome-1', 'sent'),
				row('donor-welcome-2', 'sent', second),
				row('donor-welcome-3', 'skipped'),
				row('donor-welcome-4', 'skipped'),
			]);
			mockUpdateUnsentEmailsToScheduled.mockResolvedValue([{ count: 1 }, { count: 1 }]);

			await resumeContributorSequence('donor-welcome', 'contributor-1');

			expect(mockUpdateUnsentEmailsToScheduled).toHaveBeenCalledWith([
				{ id: 'row-donor-welcome-3', scheduledFor: daysFromNow(days) },
				{ id: 'row-donor-welcome-4', scheduledFor: daysFromNow(days + 26) },
			]);
		});

		test('resumes nothing while the series are off', async () => {
			delete process.env.WELCOME_SEQUENCES_ENABLED;

			await expect(resumeContributorSequence('donor-welcome', 'contributor-1')).resolves.toEqual({
				success: true,
				data: { scheduled: 0 },
			});
			expect(mockFindSentEmailsOfContributor).not.toHaveBeenCalled();
		});
	});

	describe('dispatchScheduledNotifications', () => {
		test('asks for due rows with the retry limit and a batch size', async () => {
			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 0, failed: 0, claimed: 0 },
			});

			expect(mockFindDueSentEmails).toHaveBeenCalledWith(now, 5, 50);
		});

		test('sends a due email to a subscriber with the stored language and first name', async () => {
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail()]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 1, skipped: 0, failed: 0, claimed: 0 },
			});

			expect(mockHasContributionsByEmail).toHaveBeenCalledWith('lea@example.com', ['pending', 'succeeded']);
			expect(mockSendScheduledNotification).toHaveBeenCalledWith(
				{ id: 'email-1', attempts: 0, retryAt: minutesFromNow(15) },
				{ type: 'newsletter-welcome-2', data: { firstName: 'Lea' } },
				{ email: 'lea@example.com', language: 'fr' },
			);
		});

		test('takes language and first name from the contact when it has them', async () => {
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: true });
			mockFindDueSentEmails.mockResolvedValue([
				dueSentEmail({
					type: 'donor-welcome-1',
					contactId: 'contact-1',
					language: null,
					data: { firstName: null },
					contact: { language: 'de', firstName: ' Ada ' },
				}),
			]);

			await dispatchScheduledNotifications();

			expect(mockSendScheduledNotification).toHaveBeenCalledWith(
				{ id: 'email-1', attempts: 0, retryAt: minutesFromNow(15) },
				{ type: 'donor-welcome-1', data: { firstName: 'Ada' } },
				{ email: 'lea@example.com', language: 'de' },
			);
		});

		test('falls back to the stored values for a contact without language and name', async () => {
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ contact: { language: null, firstName: '' } })]);

			await dispatchScheduledNotifications();

			expect(mockSendScheduledNotification).toHaveBeenCalledWith(
				{ id: 'email-1', attempts: 0, retryAt: minutesFromNow(15) },
				{ type: 'newsletter-welcome-2', data: { firstName: 'Lea' } },
				{ email: 'lea@example.com', language: 'fr' },
			);
		});

		test('sends without a name and language when neither the contact nor the row has them', async () => {
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ language: null, data: null })]);

			await dispatchScheduledNotifications();

			expect(mockSendScheduledNotification).toHaveBeenCalledWith(
				{ id: 'email-1', attempts: 0, retryAt: minutesFromNow(15) },
				{ type: 'newsletter-welcome-2', data: { firstName: null } },
				{ email: 'lea@example.com', language: null },
			);
		});

		test('skips the rest of the newsletter series for someone who has donated since', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: true, data: true });
			const sentEmail = dueSentEmail();
			mockFindDueSentEmails.mockResolvedValue([sentEmail]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 1, failed: 0, claimed: 0 },
			});

			expect(mockUpdateSentEmailsToSkipped).toHaveBeenCalledWith(
				sentEmail,
				newsletterTypes,
				'Has donated since the signup',
				now,
			);
			expect(mockSendScheduledNotification).not.toHaveBeenCalled();
		});

		test('skips the rest of the donor series when the donation did not succeed after all', async () => {
			const sentEmail = dueSentEmail({ type: 'donor-welcome-3' });
			mockFindDueSentEmails.mockResolvedValue([sentEmail]);

			await dispatchScheduledNotifications();

			expect(mockHasContributionsByEmail).toHaveBeenCalledWith('lea@example.com', ['succeeded']);
			expect(mockUpdateSentEmailsToSkipped).toHaveBeenCalledWith(sentEmail, donorTypes, 'Has no successful donation', now);
		});

		test('checks the donation by the linked contact and sends to its new email address', async () => {
			mockHasContributionsByContactId.mockResolvedValue({ success: true, data: true });
			mockFindDueSentEmails.mockResolvedValue([
				dueSentEmail({
					type: 'donor-welcome-3',
					toEmail: 'old@example.com',
					contactId: 'contact-1',
					contact: { email: 'new@example.com', language: 'de', firstName: 'Ada' },
				}),
			]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 1, skipped: 0, failed: 0, claimed: 0 },
			});
			expect(mockHasContributionsByContactId).toHaveBeenCalledWith('contact-1', ['succeeded']);
			expect(mockHasContributionsByEmail).not.toHaveBeenCalled();
			expect(mockSendScheduledNotification).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'email-1' }),
				{ type: 'donor-welcome-3', data: { firstName: 'Ada' } },
				{ email: 'new@example.com', language: 'de' },
			);
		});

		test('skips the rest of the series for someone who unsubscribed', async () => {
			mockSendScheduledNotification.mockResolvedValue({ success: true, data: 'unsubscribed' });
			const sentEmail = dueSentEmail();
			mockFindDueSentEmails.mockResolvedValue([sentEmail]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 1, failed: 0, claimed: 0 },
			});

			expect(mockUpdateSentEmailsToSkipped).toHaveBeenCalledWith(
				sentEmail,
				newsletterTypes,
				'Unsubscribed from these emails',
				now,
			);
		});

		test('counts a row another run has claimed on its own without touching it', async () => {
			mockSendScheduledNotification.mockResolvedValue({ success: true, data: 'claimed' });
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail()]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 0, failed: 0, claimed: 1 },
			});
			expect(mockUpdateSentEmailsToSkipped).not.toHaveBeenCalled();
		});

		test.each([
			[0, 15],
			[1, 30],
			[3, 120],
		])('retries a failed send after %i earlier attempts in %i minutes', async (attempts, minutes) => {
			mockSendScheduledNotification.mockResolvedValue({ success: false, error: 'Could not send email' });
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ attempts })]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 0, failed: 1, claimed: 0 },
			});

			expect(mockUpdateSentEmailForRetry).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'email-1', attempts }),
				{
					scheduledFor: minutesFromNow(minutes),
					errorMessage: 'Could not send email',
				},
				now,
			);
			expect(mockSendSlackAlert).not.toHaveBeenCalled();
		});

		test('alerts Slack once per run for the rows whose last attempt failed', async () => {
			mockSendScheduledNotification.mockResolvedValue({ success: false, error: 'Could not send email' });
			mockFindDueSentEmails.mockResolvedValue([
				dueSentEmail({ attempts: 4 }),
				dueSentEmail({ id: 'email-2', attempts: 4 }),
				dueSentEmail({ id: 'email-3', attempts: 1 }),
			]);

			await dispatchScheduledNotifications();

			expect(mockFindGivenUpSentEmails).toHaveBeenCalledWith(['email-1', 'email-2'], 5);
			expect(mockSendSlackAlert).toHaveBeenCalledTimes(1);
			expect(mockSendSlackAlert).toHaveBeenCalledWith('Gave up sending scheduled emails: 2 after 5 failed attempts', {
				failedIds: ['email-1', 'email-2'],
				deliveryUnknownIds: [],
				unconfirmedIds: [],
			});
		});

		test('does not alert for a last attempt that another run has sent in the meantime', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: false, error: 'Could not count contributions' });
			mockUpdateSentEmailForRetry.mockResolvedValue({ count: 0 });
			mockFindGivenUpSentEmails.mockResolvedValue([]);
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ attempts: 4 })]);

			await dispatchScheduledNotifications();

			expect(mockSendSlackAlert).not.toHaveBeenCalled();
		});

		test('ends expired claims as failed and alerts their unknown delivery without sending them again', async () => {
			mockUpdateStaleClaimsToFailed.mockResolvedValue([{ id: 'email-9' }]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 0, failed: 0, claimed: 0 },
			});

			expect(mockUpdateStaleClaimsToFailed).toHaveBeenCalledWith(minutesFromNow(-15));
			expect(mockSendScheduledNotification).not.toHaveBeenCalled();
			expect(mockSendSlackAlert).toHaveBeenCalledWith('Gave up sending scheduled emails: 1 with unknown delivery', {
				failedIds: [],
				deliveryUnknownIds: ['email-9'],
				unconfirmedIds: [],
			});
		});

		test('counts an attempt and retries later when the contributions cannot be read', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: false, error: 'Could not count contributions' });
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ attempts: 4 })]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 0, failed: 1, claimed: 0 },
			});
			expect(mockSendScheduledNotification).not.toHaveBeenCalled();
			expect(mockUpdateSentEmailForRetry).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'email-1', attempts: 4 }),
				{
					scheduledFor: minutesFromNow(240),
					errorMessage: 'Could not count contributions',
				},
				now,
			);
			expect(mockSendSlackAlert).toHaveBeenCalledWith('Gave up sending scheduled emails: 1 after 5 failed attempts', {
				failedIds: ['email-1'],
				deliveryUnknownIds: [],
				unconfirmedIds: [],
			});
		});

		test('leaves a row alone that was resumed between the read of the batch and its turn', async () => {
			mockHasContributionsByEmail.mockResolvedValue({ success: false, error: 'Could not count contributions' });
			mockFindDueSentEmails.mockImplementation(() => {
				jest.setSystemTime(minutesFromNow(1));

				return Promise.resolve([dueSentEmail()]);
			});

			await dispatchScheduledNotifications();

			expect(mockUpdateSentEmailForRetry).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'email-1' }),
				expect.anything(),
				now,
			);
		});

		test('goes on with the next row when one throws', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockSendScheduledNotification.mockRejectedValueOnce(new Error('boom'));
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail(), dueSentEmail({ id: 'email-2' })]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 1, skipped: 0, failed: 1, claimed: 0 },
			});
			expect(mockUpdateSentEmailForRetry).toHaveBeenCalledWith(
				expect.objectContaining({ id: 'email-1' }),
				{
					scheduledFor: minutesFromNow(15),
					errorMessage: 'Could not dispatch scheduled notification',
				},
				now,
			);
		});

		test('leaves the rest of the batch for the next run once its time is up', async () => {
			mockSendScheduledNotification.mockImplementationOnce(() => {
				jest.setSystemTime(minutesFromNow(4.5));

				return Promise.resolve({ success: true, data: 'sent' });
			});
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail(), dueSentEmail({ id: 'email-2' })]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 1, skipped: 0, failed: 0, claimed: 0 },
			});
			expect(mockSendScheduledNotification).toHaveBeenCalledTimes(1);
		});

		test('skips a scheduled row whose type belongs to no sequence', async () => {
			const sentEmail = dueSentEmail({ type: 'monthly-summary' });
			mockFindDueSentEmails.mockResolvedValue([sentEmail]);

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 1, failed: 0, claimed: 0 },
			});
			expect(mockUpdateSentEmailsToSkipped).toHaveBeenCalledWith(sentEmail, [], 'Not part of a sequence', now);
		});

		test('returns an error when the due rows cannot be read', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockFindDueSentEmails.mockRejectedValue(new Error('database down'));

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: false,
				error: 'Could not dispatch scheduled notifications',
			});
			expect(mockSendSlackAlert).not.toHaveBeenCalled();
		});

		test('still alerts the claims it ended as failed when the due rows cannot be read', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockUpdateStaleClaimsToFailed.mockResolvedValue([{ id: 'email-9' }]);
			mockFindDueSentEmails.mockRejectedValue(new Error('database down'));

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: false,
				error: 'Could not dispatch scheduled notifications',
			});
			expect(mockSendSlackAlert).toHaveBeenCalledWith('Gave up sending scheduled emails: 1 with unknown delivery', {
				failedIds: [],
				deliveryUnknownIds: ['email-9'],
				unconfirmedIds: [],
			});
		});

		test('alerts the failed last attempts as unconfirmed when their status cannot be read', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockSendScheduledNotification.mockResolvedValue({ success: false, error: 'Could not send email' });
			mockUpdateStaleClaimsToFailed.mockResolvedValue([{ id: 'email-9' }]);
			mockFindDueSentEmails.mockResolvedValue([dueSentEmail({ attempts: 4 }), dueSentEmail({ id: 'email-2', attempts: 1 })]);
			mockFindGivenUpSentEmails.mockRejectedValue(new Error('database down'));

			await expect(dispatchScheduledNotifications()).resolves.toEqual({
				success: false,
				error: 'Could not dispatch scheduled notifications',
			});
			expect(mockSendSlackAlert).toHaveBeenCalledTimes(1);
			expect(mockSendSlackAlert).toHaveBeenCalledWith(
				'Gave up sending scheduled emails: 1 with unknown delivery, maybe 1 after 5 failed attempts',
				{ failedIds: [], deliveryUnknownIds: ['email-9'], unconfirmedIds: ['email-1'] },
			);
		});
	});
});
