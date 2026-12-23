const mockSendSendgridEmail = jest.fn();
const mockVerifySendgridEventWebhook = jest.fn();
const mockIsAdmin = jest.fn();
const mockFindContactIdByEmail = jest.fn();
const mockFindContactEmailAndLanguage = jest.fn();
const mockFindPaginatedSentEmails = jest.fn();
const mockFindSentEmailByIdempotencyKey = jest.fn();
const mockCountSentEmailsSince = jest.fn();
const mockCreateSentEmail = jest.fn();
const mockUpdateSentEmailIfRetryable = jest.fn();
const mockUpdateSentEmail = jest.fn();
const mockUpdateClaimedSentEmailToFailed = jest.fn();
const mockUpdateStaleClaimToFailed = jest.fn();
const mockUpdateSentEmailStatusIfIn = jest.fn();
const mockRenderNotification = jest.fn();
const mockSendSlackAlert = jest.fn();
const mockIsSendgridGroupSuppressed = jest.fn();

jest.mock('@/integrations/sendgrid/sendgrid-subscription.integration', () => ({
	isSendgridGroupSuppressed: mockIsSendgridGroupSuppressed,
}));

jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: mockSendSlackAlert,
}));

jest.mock('@/integrations/sendgrid/sendgrid-mail.integration', () => ({
	sendSendgridEmail: mockSendSendgridEmail,
}));

jest.mock('@/integrations/sendgrid/sendgrid-events.integration', () => ({
	verifySendgridEventWebhook: mockVerifySendgridEventWebhook,
}));

jest.mock('./mail-templates.service', () => ({
	renderNotification: mockRenderNotification,
}));

jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));

jest.mock('./mail.repository', () => ({
	findContactIdByEmail: mockFindContactIdByEmail,
	findContactEmailAndLanguage: mockFindContactEmailAndLanguage,
	findPaginatedSentEmails: mockFindPaginatedSentEmails,
	findSentEmailByIdempotencyKey: mockFindSentEmailByIdempotencyKey,
	countSentEmailsSince: mockCountSentEmailsSince,
	createSentEmail: mockCreateSentEmail,
	updateSentEmailIfRetryable: mockUpdateSentEmailIfRetryable,
	updateSentEmail: mockUpdateSentEmail,
	updateClaimedSentEmailToFailed: mockUpdateClaimedSentEmailToFailed,
	updateStaleClaimToFailed: mockUpdateStaleClaimToFailed,
	updateSentEmailStatusIfIn: mockUpdateSentEmailStatusIfIn,
}));

import {
	countRecentNotifications,
	getPaginatedSentEmailTableView,
	handleSendgridEvents,
	sendNotification,
	sendScheduledNotification,
	sendTestNotification,
} from './mail.service';
import type { SendNotificationInput, SentEmailTableQuery } from './mail.types';

const tableQuery: SentEmailTableQuery = {
	page: 1,
	pageSize: 10,
	search: '',
	sortBy: 'sentAt',
	sortDirection: 'desc',
};

describe('mail service', () => {
	const originalEnv = { ...process.env };

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.SENDGRID_API_KEY = 'test-api-key';
		process.env.SENDGRID_FROM_EMAIL = 'sender@example.com';
		process.env.MONTHLY_SUMMARY_RECIPIENTS = 'one@example.com, two@example.com';
		mockSendSendgridEmail.mockResolvedValue({ success: true, data: { messageId: 'msg-1' } });
		mockVerifySendgridEventWebhook.mockReturnValue({ success: true, data: true });
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
		mockFindContactIdByEmail.mockResolvedValue(null);
		mockFindPaginatedSentEmails.mockResolvedValue({ sentEmails: [], totalCount: 0 });
		mockFindSentEmailByIdempotencyKey.mockResolvedValue(null);
		mockCreateSentEmail.mockResolvedValue({ kind: 'created', id: 'email-1' });
		mockUpdateSentEmailIfRetryable.mockResolvedValue({ count: 0 });
		mockUpdateStaleClaimToFailed.mockResolvedValue({ count: 0 });
		mockUpdateSentEmail.mockResolvedValue({ id: 'email-1' });
		mockUpdateSentEmailStatusIfIn.mockResolvedValue({ count: 1 });
		mockRenderNotification.mockResolvedValue({ success: true, data: { subject: 'Subject', text: 'Body' } });
		mockIsSendgridGroupSuppressed.mockResolvedValue({ success: true, data: false });
	});

	afterEach(() => {
		process.env = { ...originalEnv };
	});

	describe('sendNotification', () => {
		const input: SendNotificationInput = {
			type: 'campaign-edited',
			data: {
				id: 'campaign-1',
				slug: 'campaign',
				title: 'Campaign',
				storyId: 1,
				editorName: 'Ada',
				changedFields: ['title'],
				hadUnpublishedChanges: false,
			},
		};

		beforeEach(() => {
			process.env.CAMPAIGN_NOTIFICATION_RECIPIENTS = 'one@example.com, two@example.com';
		});

		test('returns an error when SendGrid configuration is missing', async () => {
			delete process.env.SENDGRID_FROM_EMAIL;

			await expect(sendNotification(input)).resolves.toEqual({
				success: false,
				error: 'Missing required SendGrid environment variables',
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('returns an error when the staff receivers are not set', async () => {
			delete process.env.CAMPAIGN_NOTIFICATION_RECIPIENTS;

			await expect(sendNotification(input)).resolves.toEqual({
				success: false,
				error: 'Notification recipients not set',
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('sends once to a receiver listed twice', async () => {
			process.env.CAMPAIGN_NOTIFICATION_RECIPIENTS = 'one@example.com, one@example.com';

			await expect(sendNotification(input)).resolves.toEqual({ success: true, data: { sent: 1, skipped: 0 } });
			expect(mockSendSendgridEmail).toHaveBeenCalledTimes(1);
		});

		test('logs and sends one email per receiver, tagged with type and log id', async () => {
			mockFindContactIdByEmail.mockImplementation((email: string) =>
				Promise.resolve(email === 'one@example.com' ? { id: 'contact-1' } : null),
			);

			await expect(
				sendNotification({ ...input, idempotencyKey: 'campaign-edited:1', campaignId: 'campaign-1' }),
			).resolves.toEqual({ success: true, data: { sent: 2, skipped: 0 } });

			expect(mockCreateSentEmail).toHaveBeenCalledWith({
				toEmail: 'one@example.com',
				fromEmail: 'sender@example.com',
				subject: 'Subject',
				body: 'Body',
				bodyHtml: null,
				language: 'en',
				contactId: 'contact-1',
				type: 'campaign-edited',
				status: 'queued',
				idempotencyKey: 'campaign-edited:1:one@example.com',
				campaignId: 'campaign-1',
			});
			expect(mockSendSendgridEmail).toHaveBeenCalledWith({
				to: 'two@example.com',
				from: 'sender@example.com',
				subject: 'Subject',
				text: 'Body',
				html: undefined,
				categories: ['internal', 'campaign-edited'],
				customArgs: { sent_email_id: 'email-1' },
			});
			expect(mockUpdateSentEmail).toHaveBeenCalledWith('email-1', expect.objectContaining({ providerMessageId: 'msg-1' }));
			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-1',
				['queued', 'failed'],
				expect.objectContaining({ status: 'sent', errorMessage: null }),
			);
		});

		test('skips receivers whose log row is sent, accepted by SendGrid or claimed by another run', async () => {
			mockFindSentEmailByIdempotencyKey.mockResolvedValue({ id: 'email-1', attempts: 0 });

			await expect(sendNotification({ ...input, idempotencyKey: 'campaign-edited:1' })).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 2 },
			});
			expect(mockUpdateSentEmailIfRetryable).toHaveBeenCalledTimes(2);
			expect(mockCreateSentEmail).not.toHaveBeenCalled();
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('skips when a parallel run logged the email first', async () => {
			mockCreateSentEmail.mockResolvedValue({ kind: 'duplicate' });

			await expect(sendNotification({ ...input, idempotencyKey: 'campaign-edited:1' })).resolves.toEqual({
				success: true,
				data: { sent: 0, skipped: 2 },
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('retries a failed email on the same log row once it claimed the row', async () => {
			jest.useFakeTimers({ now: new Date('2026-12-01T12:00:00.000Z') });
			mockFindSentEmailByIdempotencyKey.mockResolvedValue({ id: 'email-7', attempts: 1 });
			mockUpdateSentEmailIfRetryable.mockResolvedValue({ count: 1 });

			await expect(sendNotification({ ...input, idempotencyKey: 'campaign-edited:1' })).resolves.toEqual({
				success: true,
				data: { sent: 2, skipped: 0 },
			});
			jest.useRealTimers();
			expect(mockCreateSentEmail).not.toHaveBeenCalled();
			expect(mockUpdateSentEmailIfRetryable).toHaveBeenCalledWith(
				{ id: 'email-7', attempts: 1 },
				new Date('2026-12-01T12:00:00.000Z'),
				{
					toEmail: 'one@example.com',
					fromEmail: 'sender@example.com',
					subject: 'Subject',
					body: 'Body',
					bodyHtml: null,
					language: 'en',
				},
			);
			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-7',
				['queued', 'failed'],
				expect.objectContaining({ status: 'sent' }),
			);
		});

		test('never resends an email whose earlier attempt stopped mid-send, and alerts', async () => {
			jest.useFakeTimers({ now: new Date('2026-12-01T12:00:00.000Z') });
			mockFindSentEmailByIdempotencyKey.mockResolvedValue({ id: 'email-7', attempts: 1 });
			mockUpdateStaleClaimToFailed.mockResolvedValue({ count: 1 });

			await expect(sendNotification({ ...input, idempotencyKey: 'campaign-edited:1' })).resolves.toEqual({
				success: false,
				error: 'Could not send notification',
			});
			jest.useRealTimers();
			expect(mockUpdateStaleClaimToFailed).toHaveBeenCalledWith(
				{ id: 'email-7', attempts: 1 },
				new Date('2026-12-01T11:45:00.000Z'),
			);
			expect(mockUpdateSentEmailIfRetryable).not.toHaveBeenCalled();
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
			expect(mockSendSlackAlert).toHaveBeenCalledWith(
				'Did not resend campaign-edited: an earlier attempt stopped mid-send. Delivery unknown.',
				{ sentEmailId: 'email-7' },
			);
		});

		test('returns the render error without sending', async () => {
			mockRenderNotification.mockResolvedValue({ success: false, error: 'Could not render email' });

			await expect(sendNotification(input)).resolves.toEqual({
				success: false,
				error: 'Could not render email',
			});
			expect(mockRenderNotification).toHaveBeenCalledWith(input, 'en', 'send');
			expect(mockCreateSentEmail).not.toHaveBeenCalled();
		});

		test('finishes every delivery before it reports a failed one', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockFindContactIdByEmail.mockImplementation((email: string) =>
				email === 'one@example.com' ? Promise.reject(new Error('Database down')) : Promise.resolve(null),
			);

			await expect(sendNotification(input)).resolves.toEqual({
				success: false,
				error: 'Could not send notification',
			});
			expect(mockSendSendgridEmail).toHaveBeenCalledTimes(1);
			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-1',
				['queued', 'failed'],
				expect.objectContaining({ status: 'sent' }),
			);
		});

		test('reports an email SendGrid accepted as sent even when its log row cannot be updated', async () => {
			const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockUpdateSentEmail.mockRejectedValue(new Error('Database down'));

			await expect(sendNotification(input)).resolves.toEqual({ success: true, data: { sent: 2, skipped: 0 } });
			expect(consoleError).toHaveBeenCalledWith(
				'Sent notification but could not log it',
				expect.objectContaining({ type: 'campaign-edited', sentEmailId: 'email-1' }),
			);
		});

		test('marks the log row as failed when SendGrid fails', async () => {
			mockSendSendgridEmail.mockResolvedValue({ success: false, error: 'Could not send email' });

			await expect(sendNotification(input)).resolves.toEqual({
				success: false,
				error: 'Could not send notification',
			});
			expect(mockUpdateClaimedSentEmailToFailed).toHaveBeenCalledWith(
				{ id: 'email-1', attempts: 0 },
				expect.objectContaining({ errorMessage: 'Could not send email', scheduledFor: undefined }),
			);
		});

		describe('to one person', () => {
			const welcome = { type: 'newsletter-welcome-1', data: { firstName: 'Lea' } } as const;

			beforeEach(() => {
				process.env.SENDGRID_WELCOME_GROUP_ID = '45640';
				mockRenderNotification.mockResolvedValue({
					success: true,
					data: { subject: 'Bienvenue Lea', text: 'Bonjour Lea', html: '<html lang="fr"></html>' },
				});
			});

			test('sends marketing emails from their own sender through their unsubscribe group', async () => {
				await sendNotification({ ...welcome, to: { email: 'new@example.com', language: 'en' } });

				expect(mockCreateSentEmail).toHaveBeenCalledWith(expect.objectContaining({ fromEmail: 'aurelie@socialincome.org' }));
				expect(mockSendSendgridEmail).toHaveBeenCalledWith(
					expect.objectContaining({
						from: 'aurelie@socialincome.org',
						fromName: 'Aurélie Schmiedlin (Social Income)',
						unsubscribeGroupId: 45640,
					}),
				);
			});

			test.each([undefined, '', 'welcome', '-1', '45640.5'])(
				'refuses to send a marketing email with the unsubscribe group %p',
				async (groupId) => {
					if (groupId === undefined) {
						delete process.env.SENDGRID_WELCOME_GROUP_ID;
					} else {
						process.env.SENDGRID_WELCOME_GROUP_ID = groupId;
					}

					await expect(sendNotification({ ...welcome, to: { email: 'new@example.com', language: 'en' } })).resolves.toEqual({
						success: false,
						error: 'Unsubscribe group not set',
					});
					expect(mockSendSendgridEmail).not.toHaveBeenCalled();
					expect(mockSendSlackAlert).toHaveBeenCalledWith(
						'Did not send newsletter-welcome-1: SENDGRID_WELCOME_GROUP_ID is not a SendGrid unsubscribe group id',
					);
				},
			);

			test('sends other emails without the unsubscribe group of the marketing emails', async () => {
				delete process.env.SENDGRID_WELCOME_GROUP_ID;

				await expect(sendNotification(input)).resolves.toEqual(expect.objectContaining({ success: true }));
				expect(mockSendSlackAlert).not.toHaveBeenCalled();
			});

			test('sends to a contact in their language and logs the HTML', async () => {
				mockFindContactEmailAndLanguage.mockResolvedValue({ email: 'lea@example.com', language: 'fr' });

				await expect(sendNotification({ ...welcome, to: { contactId: 'contact-1' } })).resolves.toEqual({
					success: true,
					data: { sent: 1, skipped: 0 },
				});

				expect(mockRenderNotification).toHaveBeenCalledWith(expect.objectContaining(welcome), 'fr', 'send');
				expect(mockFindContactIdByEmail).not.toHaveBeenCalled();
				expect(mockCreateSentEmail).toHaveBeenCalledWith(
					expect.objectContaining({
						toEmail: 'lea@example.com',
						contactId: 'contact-1',
						language: 'fr',
						body: 'Bonjour Lea',
						bodyHtml: '<html lang="fr"></html>',
					}),
				);
				expect(mockSendSendgridEmail).toHaveBeenCalledWith(
					expect.objectContaining({ to: 'lea@example.com', html: '<html lang="fr"></html>' }),
				);
			});

			test.each([null, 'kri'])('falls back to English for a contact with the language %s', async (language) => {
				mockFindContactEmailAndLanguage.mockResolvedValue({ email: 'lea@example.com', language });

				await sendNotification({ ...welcome, to: { contactId: 'contact-1' } });

				expect(mockRenderNotification).toHaveBeenCalledWith(expect.anything(), 'en', 'send');
			});

			test('returns an error for a contact without an email address', async () => {
				jest.spyOn(console, 'warn').mockImplementation(() => undefined);
				mockFindContactEmailAndLanguage.mockResolvedValue({ email: null, language: 'de' });

				await expect(sendNotification({ ...welcome, to: { contactId: 'contact-1' } })).resolves.toEqual({
					success: false,
					error: 'Contact has no email address',
				});
				expect(mockSendSendgridEmail).not.toHaveBeenCalled();
			});

			test('sends to a bare address in the given language and links a matching contact', async () => {
				mockFindContactIdByEmail.mockResolvedValue({ id: 'contact-2' });

				await expect(sendNotification({ ...welcome, to: { email: 'new@example.com', language: 'it' } })).resolves.toEqual({
					success: true,
					data: { sent: 1, skipped: 0 },
				});

				expect(mockRenderNotification).toHaveBeenCalledWith(expect.anything(), 'it', 'send');
				expect(mockCreateSentEmail).toHaveBeenCalledWith(
					expect.objectContaining({ toEmail: 'new@example.com', contactId: 'contact-2', language: 'it' }),
				);
			});
		});

		describe('login link', () => {
			const loginUrl = 'https://auth.example.org/action?mode=signIn&oobCode=one-time-code';
			const redactedUrl = 'https://login-link.invalid/redacted';
			const loginLink: SendNotificationInput = {
				type: 'magic-login-link',
				data: { loginUrl },
				to: { email: 'ada@example.com', language: 'de' },
			};

			beforeEach(() => {
				mockRenderNotification.mockResolvedValue({
					success: true,
					data: {
						subject: 'Dein Anmeldelink',
						text: `Anmelden ${loginUrl}`,
						html: `<a href="${loginUrl}">Anmelden</a>`,
						logged: { text: `Anmelden ${redactedUrl}`, html: `<a href="${redactedUrl}">Anmelden</a>` },
					},
				});
			});

			test('sends the link but logs the copy without it', async () => {
				await expect(sendNotification(loginLink)).resolves.toEqual({ success: true, data: { sent: 1, skipped: 0 } });

				expect(mockSendSendgridEmail).toHaveBeenCalledWith(
					expect.objectContaining({ text: `Anmelden ${loginUrl}`, html: `<a href="${loginUrl}">Anmelden</a>` }),
				);
				expect(mockCreateSentEmail).toHaveBeenCalledWith(
					expect.objectContaining({
						type: 'magic-login-link',
						body: `Anmelden ${redactedUrl}`,
						bodyHtml: `<a href="${redactedUrl}">Anmelden</a>`,
					}),
				);
				expect(JSON.stringify(mockCreateSentEmail.mock.calls)).not.toContain('one-time-code');
			});

			test('sends without click tracking, which would hand the link to SendGrid', async () => {
				await sendNotification(loginLink);

				expect(mockSendSendgridEmail).toHaveBeenCalledWith(
					expect.objectContaining({ clickTracking: false, categories: ['auth', 'magic-login-link'] }),
				);
			});
		});

		test('keeps click tracking for emails without a one-time link', async () => {
			await sendNotification(input);

			expect(mockSendSendgridEmail).toHaveBeenCalledWith(expect.not.objectContaining({ clickTracking: false }));
		});
	});

	describe('countRecentNotifications', () => {
		test('counts the emails of a type to one address since the given time', async () => {
			mockCountSentEmailsSince.mockResolvedValue(2);
			const since = new Date('2026-12-18T10:00:00.000Z');

			await expect(countRecentNotifications('magic-login-link', 'ada@example.com', since)).resolves.toEqual({
				success: true,
				data: 2,
			});
			expect(mockCountSentEmailsSince).toHaveBeenCalledWith('magic-login-link', 'ada@example.com', since);
		});

		test('returns a stable error when the count fails', async () => {
			mockCountSentEmailsSince.mockRejectedValue(new Error('Database unavailable'));

			await expect(countRecentNotifications('magic-login-link', 'ada@example.com', new Date())).resolves.toEqual({
				success: false,
				error: 'Could not count sent emails',
			});
		});
	});

	describe('sendScheduledNotification', () => {
		const content = { type: 'donor-welcome-2', data: { firstName: 'Lea' } } as const;
		const receiver = { email: 'lea@example.com', language: 'fr' } as const;
		const retryAt = new Date('2026-12-10T13:00:00.000Z');
		const scheduled = { id: 'email-7', attempts: 2, retryAt };

		beforeEach(() => {
			process.env.SENDGRID_WELCOME_GROUP_ID = '45640';
			mockUpdateSentEmailIfRetryable.mockResolvedValue({ count: 1 });
			mockRenderNotification.mockResolvedValue({
				success: true,
				data: { subject: 'Bonjour Lea', text: 'Texte', html: '<html lang="fr"></html>' },
			});
		});

		test('claims the scheduled row, fills in what was rendered and sends it', async () => {
			jest.useFakeTimers({ now: new Date('2026-12-10T12:00:00.000Z') });
			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: true,
				data: 'sent',
			});
			jest.useRealTimers();

			expect(mockIsSendgridGroupSuppressed).toHaveBeenCalledWith('lea@example.com', 45640);
			expect(mockRenderNotification).toHaveBeenCalledWith(content, 'fr', 'send');
			expect(mockUpdateSentEmailIfRetryable).toHaveBeenCalledWith(
				{ id: 'email-7', attempts: 2, retryAt },
				new Date('2026-12-10T12:00:00.000Z'),
				{
					toEmail: 'lea@example.com',
					fromEmail: 'aurelie@socialincome.org',
					subject: 'Bonjour Lea',
					body: 'Texte',
					bodyHtml: '<html lang="fr"></html>',
					language: 'fr',
				},
			);
			expect(mockCreateSentEmail).not.toHaveBeenCalled();
			expect(mockFindSentEmailByIdempotencyKey).not.toHaveBeenCalled();
			expect(mockUpdateStaleClaimToFailed).not.toHaveBeenCalled();
			expect(mockSendSendgridEmail).toHaveBeenCalledWith(
				expect.objectContaining({
					to: 'lea@example.com',
					customArgs: { sent_email_id: 'email-7' },
					unsubscribeGroupId: 45640,
				}),
			);
		});

		test.each([null, 'kri'])('renders in English for the language %s', async (language) => {
			await sendScheduledNotification(scheduled, content, { email: 'lea@example.com', language });

			expect(mockRenderNotification).toHaveBeenCalledWith(content, 'en', 'send');
		});

		test('does not send to someone who unsubscribed from the group', async () => {
			mockIsSendgridGroupSuppressed.mockResolvedValue({ success: true, data: true });

			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: true,
				data: 'unsubscribed',
			});
			expect(mockUpdateSentEmailIfRetryable).not.toHaveBeenCalled();
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('sends anyway when the unsubscribe status cannot be read', async () => {
			mockIsSendgridGroupSuppressed.mockResolvedValue({ success: false, error: 'Could not get unsubscribe status' });

			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: true,
				data: 'sent',
			});
		});

		test('leaves a row alone that another run has already claimed', async () => {
			mockUpdateSentEmailIfRetryable.mockResolvedValue({ count: 0 });

			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: true,
				data: 'claimed',
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('returns an error and marks the row failed when SendGrid rejects the email', async () => {
			mockSendSendgridEmail.mockResolvedValue({ success: false, error: 'Could not send email' });

			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: false,
				error: 'Could not send email',
			});
			expect(mockUpdateClaimedSentEmailToFailed).toHaveBeenCalledWith(
				{ id: 'email-7', attempts: 3 },
				expect.objectContaining({ errorMessage: 'Could not send email', scheduledFor: retryAt }),
			);
		});

		test('returns the render error without claiming the row', async () => {
			mockRenderNotification.mockResolvedValue({ success: false, error: 'Could not render email' });

			await expect(sendScheduledNotification(scheduled, content, receiver)).resolves.toEqual({
				success: false,
				error: 'Could not render email',
			});
			expect(mockUpdateSentEmailIfRetryable).not.toHaveBeenCalled();
		});
	});

	describe('sendTestNotification', () => {
		const content = { type: 'newsletter-welcome-2', data: { firstName: 'Lea' } } as const;
		const to = { email: 'reviewer@example.com', language: 'de' } as const;

		beforeEach(() => {
			process.env.SENDGRID_WELCOME_GROUP_ID = '45640';
			mockRenderNotification.mockResolvedValue({
				success: true,
				data: { subject: 'Hallo Lea', text: 'Text', html: '<html lang="de"></html>' },
			});
		});

		test('sends the email marked as a test through its unsubscribe group, without logging it', async () => {
			await expect(sendTestNotification(content, to)).resolves.toEqual({ success: true, data: undefined });

			expect(mockRenderNotification).toHaveBeenCalledWith(content, 'de', 'send');
			expect(mockSendSendgridEmail).toHaveBeenCalledWith({
				to: 'reviewer@example.com',
				from: 'aurelie@socialincome.org',
				fromName: 'Aurélie Schmiedlin (Social Income)',
				subject: '[Test] Hallo Lea',
				text: 'Text',
				html: '<html lang="de"></html>',
				categories: ['marketing', 'newsletter-welcome-2', 'test'],
				customArgs: {},
				unsubscribeGroupId: 45640,
			});
			expect(mockCreateSentEmail).not.toHaveBeenCalled();
			expect(mockFindSentEmailByIdempotencyKey).not.toHaveBeenCalled();
			expect(mockUpdateSentEmail).not.toHaveBeenCalled();
			expect(mockIsSendgridGroupSuppressed).not.toHaveBeenCalled();
		});

		test('returns an error when the unsubscribe group is not set', async () => {
			delete process.env.SENDGRID_WELCOME_GROUP_ID;

			await expect(sendTestNotification(content, to)).resolves.toEqual({
				success: false,
				error: 'Unsubscribe group not set',
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('returns the render error without sending', async () => {
			mockRenderNotification.mockResolvedValue({ success: false, error: 'Could not render email' });

			await expect(sendTestNotification(content, to)).resolves.toEqual({
				success: false,
				error: 'Could not render email',
			});
			expect(mockSendSendgridEmail).not.toHaveBeenCalled();
		});

		test('returns the SendGrid error', async () => {
			mockSendSendgridEmail.mockResolvedValue({ success: false, error: 'Could not send email' });

			await expect(sendTestNotification(content, to)).resolves.toEqual({
				success: false,
				error: 'Could not send email',
			});
		});
	});

	describe('handleSendgridEvents', () => {
		const webhook = (events: unknown) => ({
			signature: 'signature',
			timestamp: '1700000000',
			rawBody: JSON.stringify(events),
		});

		test('rejects requests with an invalid signature', async () => {
			mockVerifySendgridEventWebhook.mockReturnValue({ success: true, data: false });

			await expect(handleSendgridEvents(webhook([]))).resolves.toEqual({
				success: false,
				error: 'Invalid SendGrid signature',
				status: 403,
			});
			expect(mockUpdateSentEmailStatusIfIn).not.toHaveBeenCalled();
		});

		test('rejects a payload that is not a list of events', async () => {
			await expect(handleSendgridEvents(webhook({ event: 'delivered' }))).resolves.toEqual({
				success: false,
				error: 'Invalid SendGrid event payload',
				status: 400,
			});
		});

		test('only moves a status forward', async () => {
			await expect(
				handleSendgridEvents(
					webhook([{ event: 'delivered', timestamp: 1700000000, sent_email_id: 'email-1', response: '250 OK' }]),
				),
			).resolves.toEqual({ success: true, data: { updated: 1 } });

			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-1',
				['queued', 'sent', 'failed', 'deferred', 'scheduled'],
				{
					status: 'delivered',
					errorMessage: null,
					statusUpdatedAt: new Date(1700000000 * 1000),
				},
			);
		});

		test('applies the valid events of a batch that contains an invalid one', async () => {
			jest.spyOn(console, 'warn').mockImplementation(() => undefined);

			await expect(
				handleSendgridEvents(
					webhook([
						{ event: 'delivered', timestamp: '1700000000', sent_email_id: 'email-1' },
						'not an event',
						{ event: 'delivered', timestamp: 1700000000, sent_email_id: 'email-2' },
					]),
				),
			).resolves.toEqual({ success: true, data: { updated: 1 } });

			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledTimes(1);
			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-2',
				expect.any(Array),
				expect.objectContaining({ status: 'delivered' }),
			);
		});

		test('keeps the reason of a bounce', async () => {
			await handleSendgridEvents(
				webhook([{ event: 'bounce', timestamp: 1700000000, sent_email_id: 'email-1', reason: '550 No such user' }]),
			);

			expect(mockUpdateSentEmailStatusIfIn).toHaveBeenCalledWith(
				'email-1',
				expect.any(Array),
				expect.objectContaining({ status: 'bounced', errorMessage: '550 No such user' }),
			);
		});

		test('passes a missing webhook configuration on as unavailable', async () => {
			mockVerifySendgridEventWebhook.mockReturnValue({
				success: false,
				error: 'SendGrid event webhook is not configured',
				status: 503,
			});

			await expect(handleSendgridEvents(webhook([]))).resolves.toEqual({
				success: false,
				error: 'SendGrid event webhook is not configured',
				status: 503,
			});
		});

		test('ignores events without a log id and events that change no status', async () => {
			await expect(
				handleSendgridEvents(
					webhook([
						{ event: 'delivered', timestamp: 1700000000 },
						{ event: 'processed', timestamp: 1700000000, sent_email_id: 'email-1' },
						{ event: 'click', timestamp: 1700000000, sent_email_id: 'email-1' },
						{ event: 'constructor', timestamp: 1700000000, sent_email_id: 'email-1' },
					]),
				),
			).resolves.toEqual({ success: true, data: { updated: 0 } });
			expect(mockUpdateSentEmailStatusIfIn).not.toHaveBeenCalled();
		});
	});

	describe('getPaginatedSentEmailTableView', () => {
		test('returns paginated sent emails and formats the contact', async () => {
			mockFindPaginatedSentEmails.mockResolvedValue({
				sentEmails: [
					{
						id: 'email-1',
						sentAt: new Date('2026-09-01T10:00:00.000Z'),
						toEmail: 'recipient@example.com',
						fromEmail: 'sender@example.com',
						subject: 'Monthly summary',
						body: 'Summary body',
						type: null,
						language: null,
						status: 'bounced',
						errorMessage: 'Mailbox does not exist',
						contact: { firstName: 'Ada', lastName: 'Lovelace', email: 'recipient@example.com' },
					},
				],
				totalCount: 1,
			});

			await expect(getPaginatedSentEmailTableView('admin-1', tableQuery)).resolves.toEqual({
				success: true,
				data: {
					tableRows: [
						{
							id: 'email-1',
							sentAt: new Date('2026-09-01T10:00:00.000Z'),
							toEmail: 'recipient@example.com',
							fromEmail: 'sender@example.com',
							subject: 'Monthly summary',
							body: 'Summary body',
							type: '',
							language: '',
							status: 'bounced',
							errorMessage: 'Mailbox does not exist',
							contact: 'Ada Lovelace recipient@example.com',
						},
					],
					totalCount: 1,
				},
			});
			expect(mockIsAdmin).toHaveBeenCalledWith('admin-1');
			expect(mockFindPaginatedSentEmails).toHaveBeenCalledWith(tableQuery, undefined);
		});

		test('requires admin access', async () => {
			mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

			await expect(getPaginatedSentEmailTableView('user-1', tableQuery)).resolves.toEqual({
				success: false,
				error: 'Permission denied',
			});
			expect(mockFindPaginatedSentEmails).not.toHaveBeenCalled();
		});

		test('returns a stable error when the sent email query fails', async () => {
			mockFindPaginatedSentEmails.mockRejectedValue(new Error('Database unavailable'));

			await expect(getPaginatedSentEmailTableView('admin-1', tableQuery)).resolves.toEqual({
				success: false,
				error: 'Could not fetch sent emails',
			});
		});
	});
});
