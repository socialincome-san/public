import { SentEmailStatus } from '@/generated/prisma/enums';
import {
	verifySendgridEventWebhook,
	type SendgridEventWebhookInput,
} from '@/integrations/sendgrid/sendgrid-events.integration';
import { sendSendgridEmail } from '@/integrations/sendgrid/sendgrid-mail.integration';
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
	type EmailLanguage,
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
		const senderResult = resolveSender(input);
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

const resolveSender = (input: SendNotificationInput): Result<Sender> => {
	const definition = notificationTypes[input.type];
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
		sendSlackAlert(`Did not send ${input.type}: ${definition.unsubscribeGroupEnv} is not a SendGrid unsubscribe group id`);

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

const deliver = async (
	input: SendNotificationInput,
	email: RenderedEmail,
	sender: Sender,
	receiver: Receiver,
): Promise<'sent' | 'skipped' | 'failed'> => {
	const toEmail = receiver.email;
	const idempotencyKey = input.idempotencyKey ? `${input.idempotencyKey}:${toEmail}` : null;
	const existing = idempotencyKey ? await mailRepository.findSentEmailByIdempotencyKey(idempotencyKey) : null;
	const logContent = {
		fromEmail: sender.email,
		subject: email.subject,
		body: email.text,
		bodyHtml: email.html ?? null,
		language: receiver.language,
	};

	let sentEmailId = existing?.id;
	if (sentEmailId) {
		const claim = await mailRepository.updateSentEmailIfRetryable(
			sentEmailId,
			new Date(Date.now() - staleQueuedMs),
			logContent,
		);
		if (claim.count === 0) {
			return 'skipped';
		}
	} else {
		const contactId = receiver.contactId ?? (await mailRepository.findContactIdByEmail(toEmail))?.id ?? null;
		const created = await mailRepository.createSentEmail({
			...logContent,
			toEmail,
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
		template: email.template,
		categories: [notificationTypes[input.type].category, input.type],
		customArgs: { sent_email_id: sentEmailId },
		unsubscribeGroupId: sender.unsubscribeGroupId,
	});
	const now = new Date();
	if (!sendResult.success) {
		await mailRepository.updateSentEmail(sentEmailId, {
			status: 'failed',
			errorMessage: sendResult.error,
			statusUpdatedAt: now,
		});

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

// A row stays queued when the process died between logging and sending;
// after a while it no longer blocks a retry.
const staleQueuedMs = 15 * 60 * 1000;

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
