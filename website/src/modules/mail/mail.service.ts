import { SentEmailStatus } from '@/generated/prisma/enums';
import {
	verifySendgridEventWebhook,
	type SendgridEventWebhookInput,
} from '@/integrations/sendgrid/sendgrid-events.integration';
import { sendSendgridEmail } from '@/integrations/sendgrid/sendgrid-mail.integration';
import { isSendgridGroupSuppressed } from '@/integrations/sendgrid/sendgrid-subscription.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { parseCommaSeparatedList } from '@/lib/utils/string-utils';
import { isAdmin } from '@/modules/users/user.service';
import { renderNotification } from './mail-templates.service';
import * as mailRepository from './mail.repository';
import { sendgridEventSchema, sendgridEventsSchema, type SendgridEvent } from './mail.schemas';
import {
	emailLanguages,
	notificationTypes,
	sentEmailStatusRank,
	STALE_QUEUED_MS,
	type EmailLanguage,
	type NotificationContent,
	type NotificationType,
	type RenderedEmail,
	type SendNotificationInput,
	type SendNotificationResult,
	type SentEmailPaginatedTableView,
	type SentEmailTableQuery,
	type SentEmailTableViewRow,
} from './mail.types';

type Receiver = {
	email: string;
	language: EmailLanguage;
	contactId?: string;
};

type Sender = {
	email: string;
	name?: string;
	unsubscribeGroupId?: number;
};

export const sendNotification = async (input: SendNotificationInput): Promise<Result<SendNotificationResult>> => {
	try {
		const senderResult = resolveSender(input.type);
		if (!senderResult.success) {
			return resultFail(senderResult.error);
		}

		const receiversResult = await resolveReceivers(input);
		if (!receiversResult.success) {
			return resultFail(receiversResult.error);
		}

		const deliveries: { receiver: Receiver; email: RenderedEmail }[] = [];
		for (const receiver of receiversResult.data) {
			const renderResult = await renderNotification(input, receiver.language, 'send');
			if (!renderResult.success) {
				return resultFail(renderResult.error);
			}
			deliveries.push({ receiver, email: renderResult.data });
		}

		// Settle every delivery before returning, so the runtime does not stop one that is still sending.
		const settled = await Promise.allSettled(
			deliveries.map(({ receiver, email }) => deliver(input, email, senderResult.data, receiver)),
		);
		const outcomes = settled.map((outcome) => {
			if (outcome.status === 'fulfilled') {
				return outcome.value;
			}
			const error: unknown = outcome.reason;
			console.error('Could not deliver notification', { type: input.type, error });

			return 'failed';
		});
		if (outcomes.includes('failed')) {
			return resultFail('Could not send notification');
		}

		return resultOk({
			sent: outcomes.filter((outcome) => outcome === 'sent').length,
			skipped: outcomes.filter((outcome) => outcome === 'skipped').length,
		});
	} catch (error) {
		console.error('Could not send notification', { type: input.type, error });

		return resultFail('Could not send notification');
	}
};

// Sends an email the log already holds as a scheduled row. That can be weeks after it was planned,
// so SendGrid is asked first whether the person has unsubscribed since.
export const sendScheduledNotification = async (
	scheduled: ScheduledDelivery,
	content: NotificationContent,
	to: { email: string; language: string | null },
): Promise<Result<'sent' | 'claimed' | 'unsubscribed'>> => {
	const sentEmailId = scheduled.id;
	try {
		const senderResult = resolveSender(content.type);
		if (!senderResult.success) {
			return resultFail(senderResult.error);
		}

		const sender = senderResult.data;
		const receiver: Receiver = { email: to.email, language: toEmailLanguage(to.language) };
		if (sender.unsubscribeGroupId) {
			const suppressedResult = await isSendgridGroupSuppressed(receiver.email, sender.unsubscribeGroupId);
			// When the check fails the email is sent anyway: SendGrid drops it for an unsubscribed address.
			if (suppressedResult.success && suppressedResult.data) {
				return resultOk('unsubscribed');
			}
		}

		const renderResult = await renderNotification(content, receiver.language, 'send');
		if (!renderResult.success) {
			return resultFail(renderResult.error);
		}

		const outcome = await deliver({ type: content.type, scheduled }, renderResult.data, sender, receiver);
		if (outcome === 'failed') {
			return resultFail('Could not send email');
		}

		// A scheduled row is only skipped when another run claimed it first.
		return resultOk(outcome === 'skipped' ? 'claimed' : outcome);
	} catch (error) {
		console.error('Could not send scheduled notification', { type: content.type, sentEmailId, error });

		return resultFail('Could not send notification');
	}
};

// Test sends stay out of the log, so they never count as sent in the catalog or the series overview.
export const sendTestNotification = async (
	content: NotificationContent,
	to: { email: string; language: EmailLanguage },
): Promise<Result<void>> => {
	try {
		const senderResult = resolveSender(content.type);
		if (!senderResult.success) {
			return resultFail(senderResult.error);
		}

		const renderResult = await renderNotification(content, to.language, 'send');
		if (!renderResult.success) {
			return resultFail(renderResult.error);
		}

		const sender = senderResult.data;
		const email = renderResult.data;
		const sendResult = await sendSendgridEmail({
			to: to.email,
			from: sender.email,
			fromName: sender.name,
			subject: `[Test] ${email.subject}`,
			text: email.text,
			html: email.html,
			categories: [notificationTypes[content.type].category, content.type, 'test'],
			customArgs: {},
			unsubscribeGroupId: sender.unsubscribeGroupId,
		});
		if (!sendResult.success) {
			return resultFail(sendResult.error);
		}

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not send test notification', { type: content.type, error });

		return resultFail('Could not send test email');
	}
};

// Lets a caller cap how often one address gets an email anyone can request.
export const countRecentNotifications = async (
	type: NotificationType,
	toEmail: string,
	since: Date,
): Promise<Result<number>> => {
	try {
		return resultOk(await mailRepository.countSentEmailsSince(type, toEmail, since));
	} catch (error) {
		console.error('Could not count sent notifications', { type, error });

		return resultFail('Could not count sent emails');
	}
};

export const handleSendgridEvents = async (input: SendgridEventWebhookInput): Promise<Result<{ updated: number }>> => {
	const verifyResult = verifySendgridEventWebhook(input);
	if (!verifyResult.success) {
		return resultFail(verifyResult.error, verifyResult.status);
	}
	if (!verifyResult.data) {
		return resultFail('Invalid SendGrid signature', 403);
	}

	try {
		const parsed = sendgridEventsSchema.safeParse(JSON.parse(input.rawBody));
		if (!parsed.success) {
			return resultFail('Invalid SendGrid event payload', 400);
		}

		const events = parsed.data.flatMap((candidate) => {
			const event = sendgridEventSchema.safeParse(candidate);

			return event.success ? [event.data] : [];
		});
		if (events.length < parsed.data.length) {
			console.warn('Skipped invalid SendGrid events', { count: parsed.data.length - events.length });
		}

		const counts = await Promise.all(
			events.map(async (event) => {
				const status = toSentEmailStatus(event);
				if (!status || !event.sent_email_id) {
					return 0;
				}

				const result = await mailRepository.updateSentEmailStatusIfIn(event.sent_email_id, lowerStatuses(status), {
					status,
					// Delivered events carry the SMTP response too ("250 OK"), which is no error.
					errorMessage: diagnosticStatuses.includes(status) ? (event.reason ?? event.response ?? null) : null,
					statusUpdatedAt: new Date(event.timestamp * 1000),
				});

				return result.count;
			}),
		);
		const updated = counts.reduce((sum, count) => sum + count, 0);

		return resultOk({ updated });
	} catch (error) {
		console.error('Could not apply SendGrid events', { error });

		return resultFail('Could not apply SendGrid events');
	}
};

export const getPaginatedSentEmailTableView = async (
	userId: string,
	query: SentEmailTableQuery,
	type?: string,
): Promise<Result<SentEmailPaginatedTableView>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const { sentEmails, totalCount } = await mailRepository.findPaginatedSentEmails(query, type);
		const tableRows: SentEmailTableViewRow[] = sentEmails.map((sentEmail) => ({
			id: sentEmail.id,
			sentAt: sentEmail.sentAt,
			toEmail: sentEmail.toEmail,
			subject: sentEmail.subject,
			body: sentEmail.body,
			fromEmail: sentEmail.fromEmail,
			type: sentEmail.type ?? '',
			language: sentEmail.language ?? '',
			status: sentEmail.status,
			errorMessage: sentEmail.errorMessage ?? '',
			contact: sentEmail.contact
				? [sentEmail.contact.firstName, sentEmail.contact.lastName, sentEmail.contact.email].filter(Boolean).join(' ')
				: '',
		}));

		return resultOk({ tableRows, totalCount });
	} catch (error) {
		console.error('Could not fetch sent emails', { userId, error });

		return resultFail('Could not fetch sent emails');
	}
};

const resolveSender = (type: NotificationType): Result<Sender> => {
	const definition = notificationTypes[type];
	const defaultFrom = process.env.SENDGRID_FROM_EMAIL?.trim();
	if (!process.env.SENDGRID_API_KEY?.trim() || !defaultFrom) {
		return resultFail('Missing required SendGrid environment variables');
	}
	if (!('unsubscribeGroupEnv' in definition)) {
		return resultOk({ email: defaultFrom });
	}

	// Without the group, SendGrid leaves the unsubscribe links empty and ignores who unsubscribed.
	const unsubscribeGroupId = Number(process.env[definition.unsubscribeGroupEnv]);
	if (!Number.isInteger(unsubscribeGroupId) || unsubscribeGroupId <= 0) {
		sendSlackAlert(`Did not send ${type}: ${definition.unsubscribeGroupEnv} is not a SendGrid unsubscribe group id`);

		return resultFail('Unsubscribe group not set');
	}

	return resultOk({ ...definition.sender, unsubscribeGroupId });
};

const resolveReceivers = async (input: SendNotificationInput): Promise<Result<Receiver[]>> => {
	if (!('to' in input)) {
		const emails = parseCommaSeparatedList(process.env[notificationTypes[input.type].recipientsEnv]);
		if (emails.length === 0) {
			console.warn('Notification recipients not set', { type: input.type });

			return resultFail('Notification recipients not set');
		}

		return resultOk(emails.map((email): Receiver => ({ email, language: 'en' })));
	}

	if ('email' in input.to) {
		return resultOk([{ email: input.to.email, language: input.to.language }]);
	}

	const contactId = input.to.contactId;
	const contact = await mailRepository.findContactEmailAndLanguage(contactId);
	if (!contact?.email) {
		console.warn('Contact has no email address', { type: input.type, contactId });

		return resultFail('Contact has no email address');
	}

	return resultOk([{ email: contact.email, language: toEmailLanguage(contact.language), contactId }]);
};

// Contacts may have no language or one the emails are not written in, such as Krio.
const toEmailLanguage = (language: string | null): EmailLanguage =>
	emailLanguages.find((candidate) => candidate === language) ?? 'en';

// A scheduled email names its log row, as read by the dispatch, and when to try again after a failure.
type ScheduledDelivery = { id: string; attempts: number; retryAt: Date };

const deliver = async (
	input: { type: NotificationType; idempotencyKey?: string; campaignId?: string; scheduled?: ScheduledDelivery },
	email: RenderedEmail,
	sender: Sender,
	receiver: Receiver,
): Promise<'sent' | 'skipped' | 'failed'> => {
	const toEmail = receiver.email;
	const idempotencyKey = input.idempotencyKey ? `${input.idempotencyKey}:${toEmail}` : null;
	const existing =
		!input.scheduled && idempotencyKey ? await mailRepository.findSentEmailByIdempotencyKey(idempotencyKey) : null;
	// The address is written again on a claim: a scheduled email goes to the contact's current one.
	const logContent = {
		toEmail,
		fromEmail: sender.email,
		subject: email.subject,
		body: email.logged?.text ?? email.text,
		bodyHtml: email.logged?.html ?? email.html ?? null,
		language: receiver.language,
	};

	const row = input.scheduled ?? existing;
	let sentEmailId: string;
	// The attempt count this run holds; it fences the failure write below.
	let claimedAttempts = 0;
	if (row) {
		const now = new Date();
		// The dispatch already ends stale scheduled rows. A rerun with the same key must not send this one twice.
		if (existing) {
			const expired = await mailRepository.updateStaleClaimToFailed(existing, new Date(now.getTime() - STALE_QUEUED_MS));
			if (expired.count > 0) {
				sendSlackAlert(`Did not resend ${input.type}: an earlier attempt stopped mid-send. Delivery unknown.`, {
					sentEmailId: existing.id,
				});

				return 'failed';
			}
		}
		const claim = await mailRepository.updateSentEmailIfRetryable(row, now, logContent);
		if (claim.count === 0) {
			return 'skipped';
		}
		sentEmailId = row.id;
		claimedAttempts = row.attempts + 1;
	} else {
		const contactId = receiver.contactId ?? (await mailRepository.findContactIdByEmail(toEmail))?.id ?? null;
		const created = await mailRepository.createSentEmail({
			...logContent,
			contactId,
			type: input.type,
			status: 'queued',
			idempotencyKey,
			campaignId: input.campaignId ?? null,
		});
		if (created.kind === 'duplicate') {
			return 'skipped';
		}
		sentEmailId = created.id;
	}

	const sendResult = await sendSendgridEmail({
		to: toEmail,
		from: sender.email,
		fromName: sender.name,
		subject: email.subject,
		text: email.text,
		html: email.html,
		categories: [notificationTypes[input.type].category, input.type],
		customArgs: { sent_email_id: sentEmailId },
		unsubscribeGroupId: sender.unsubscribeGroupId,
		clickTracking: notificationTypes[input.type].category === 'auth' ? false : undefined,
	});
	const now = new Date();
	if (!sendResult.success) {
		await mailRepository.updateClaimedSentEmailToFailed(
			{ id: sentEmailId, attempts: claimedAttempts },
			{ errorMessage: sendResult.error, statusUpdatedAt: now, scheduledFor: input.scheduled?.retryAt },
		);

		return 'failed';
	}

	try {
		await mailRepository.updateSentEmail(sentEmailId, { providerMessageId: sendResult.data.messageId, sentAt: now });
		// A webhook event may already have moved the status past sent.
		await mailRepository.updateSentEmailStatusIfIn(sentEmailId, ['queued', 'failed'], {
			status: 'sent',
			errorMessage: null,
			statusUpdatedAt: now,
		});
	} catch (error) {
		// SendGrid accepted the email: reporting a failure would invite a rerun that sends it twice.
		// The row stays queued until a webhook event for its sent_email_id moves it on.
		console.error('Sent notification but could not log it', { type: input.type, sentEmailId, error });
	}

	return 'sent';
};

const diagnosticStatuses: SentEmailStatus[] = ['deferred', 'bounced', 'dropped'];

const sendgridEventStatuses: Record<string, SentEmailStatus> = {
	deferred: 'deferred',
	delivered: 'delivered',
	open: 'opened',
	bounce: 'bounced',
	dropped: 'dropped',
	spamreport: 'spam_reported',
};

const toSentEmailStatus = (event: SendgridEvent): SentEmailStatus | null =>
	Object.hasOwn(sendgridEventStatuses, event.event) ? sendgridEventStatuses[event.event] : null;

const lowerStatuses = (status: SentEmailStatus) =>
	Object.values(SentEmailStatus).filter((candidate) => sentEmailStatusRank[candidate] < sentEmailStatusRank[status]);
