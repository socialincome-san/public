import { SentEmailStatus } from '@/generated/prisma/enums';
import {
	verifySendgridEventWebhook,
	type SendgridEventWebhookInput,
} from '@/integrations/sendgrid/sendgrid-events.integration';
import { sendSendgridEmail } from '@/integrations/sendgrid/sendgrid-mail.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { parseCommaSeparatedList } from '@/lib/utils/string-utils';
import { isAdmin } from '@/modules/users/user.service';
import { renderNotification } from './mail-templates.service';
import * as mailRepository from './mail.repository';
import { sendgridEventSchema, sendgridEventsSchema, type SendgridEvent } from './mail.schemas';
import {
	notificationTypes,
	sentEmailStatusRank,
	type RenderedEmail,
	type SendNotificationInput,
	type SendNotificationResult,
	type SentEmailPaginatedTableView,
	type SentEmailTableQuery,
	type SentEmailTableViewRow,
} from './mail.types';

export const sendNotification = async (input: SendNotificationInput): Promise<Result<SendNotificationResult>> => {
	try {
		const from = process.env.SENDGRID_FROM_EMAIL?.trim();
		if (!process.env.SENDGRID_API_KEY?.trim() || !from) {
			return resultFail('Missing required SendGrid environment variables');
		}

		const recipients = parseCommaSeparatedList(process.env[notificationTypes[input.type].recipientsEnv]);
		if (recipients.length === 0) {
			console.warn('Notification recipients not set', { type: input.type });

			return resultFail('Notification recipients not set');
		}

		const renderResult = renderNotification(input, 'send');
		if (!renderResult.success) {
			return resultFail(renderResult.error);
		}

		// Settle every delivery before returning, so the runtime does not stop one that is still sending.
		const settled = await Promise.allSettled(recipients.map((toEmail) => deliver(input, renderResult.data, from, toEmail)));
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

const deliver = async (
	input: SendNotificationInput,
	email: RenderedEmail,
	from: string,
	toEmail: string,
): Promise<'sent' | 'skipped' | 'failed'> => {
	const idempotencyKey = input.idempotencyKey ? `${input.idempotencyKey}:${toEmail}` : null;
	const existing = idempotencyKey ? await mailRepository.findSentEmailByIdempotencyKey(idempotencyKey) : null;

	let sentEmailId = existing?.id;
	if (sentEmailId) {
		const claim = await mailRepository.updateSentEmailIfRetryable(sentEmailId, new Date(Date.now() - staleQueuedMs), {
			fromEmail: from,
			subject: email.subject,
			body: email.text,
		});
		if (claim.count === 0) {
			return 'skipped';
		}
	} else {
		const contact = await mailRepository.findContactIdByEmail(toEmail);
		const created = await mailRepository.createSentEmail({
			toEmail,
			fromEmail: from,
			subject: email.subject,
			body: email.text,
			contactId: contact?.id ?? null,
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
		from,
		subject: email.subject,
		text: email.text,
		template: email.template,
		categories: [notificationTypes[input.type].category, input.type],
		customArgs: { sent_email_id: sentEmailId },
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
