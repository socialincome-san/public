import { ContributionStatus, type SentEmailStatus } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import {
	hasContributionsByContactId,
	hasContributionsByEmail,
	hasOtherSucceededContributions,
} from '@/modules/contributions/contribution.service';
import * as mailRepository from './mail.repository';
import { scheduledEmailDataSchema } from './mail.schemas';
import { sendScheduledNotification } from './mail.service';
import {
	emailSequences,
	notificationTypes,
	STALE_QUEUED_MS,
	type EmailLanguage,
	type EmailSequence,
	type SequenceCondition,
	type SequenceProgress,
} from './mail.types';

type SequenceReceiver = { contactId: string } | { email: string; language: EmailLanguage; firstName: string | null };

// claimed: another run is sending the row, so this run left it alone.
type DispatchOutcome = 'sent' | 'skipped' | 'failed' | 'claimed';

type DueSentEmail = Awaited<ReturnType<typeof mailRepository.findDueSentEmails>>[number];

// Plans every email of the sequence for one person. Nobody is enrolled twice in the same sequence.
export const enrollInSequence = async (
	sequence: EmailSequence,
	to: SequenceReceiver,
): Promise<Result<{ scheduled: number }>> => {
	// Off unless set, so a release does not start the series before the go-live. Switching off only the
	// cron would let enrollments pile up and send a whole series at once when it comes back.
	if (!sequencesEnabled()) {
		return resultOk({ scheduled: 0 });
	}

	try {
		const receiver = await resolveSequenceReceiver(to);
		if (!receiver) {
			console.warn('Contact has no email address', { sequence });

			return resultFail('Contact has no email address');
		}

		const steps = emailSequences[sequence];
		const conditionResult = await sequenceConditions[steps[0].condition]({
			toEmail: receiver.email,
			contactId: receiver.contactId,
		});
		if (!conditionResult.success) {
			return resultFail(conditionResult.error);
		}
		if (!conditionResult.data) {
			return resultOk({ scheduled: 0 });
		}

		// A series started for a contact stays started when the contact changes their email address.
		const enrollee = 'contactId' in to ? `contact:${to.contactId}` : receiver.email.toLowerCase();
		const enrolledAt = Date.now();
		const created = await mailRepository.createScheduledSentEmails(
			steps.map((step) => ({
				toEmail: receiver.email,
				fromEmail: notificationTypes[step.type].sender.email,
				language: receiver.language,
				contactId: receiver.contactId,
				type: step.type,
				scheduledFor: new Date(enrolledAt + step.delayMinutes * 60 * 1000),
				idempotencyKey: `sequence:${step.type}:${enrollee}`,
				data: { firstName: receiver.firstName },
			})),
		);

		return resultOk({ scheduled: created.count });
	} catch (error) {
		console.error('Could not enroll in sequence', { sequence, error });

		return resultFail('Could not enroll in sequence');
	}
};

// The donor series welcomes someone after their first successful donation, so nobody who has given
// before gets it for a later one. Every older successful donation counts, and so does a newer one created
// before the window: a bank transfer announced before a card donation is only booked when its payment
// arrives. A newer one inside the window does not: two webhooks can store two donations before either
// checks, and each would see the other. Then the older one enrolls, and the contact-keyed idempotency key
// stops a second enrollment.
export const enrollFirstTimeDonor = async (
	contributor: { id: string; contactId: string },
	contribution: { id: string },
): Promise<Result<{ scheduled: number }>> => {
	const otherResult = await hasOtherSucceededContributions(
		contributor.id,
		contribution.id,
		new Date(Date.now() - parallelSuccessWindowMs),
	);
	if (!otherResult.success) {
		return resultFail(otherResult.error);
	}
	if (otherResult.data) {
		return resultOk({ scheduled: 0 });
	}

	return enrollInSequence('donor-welcome', { contactId: contributor.contactId });
};

export const getContributorSequenceProgress = async (
	sequence: EmailSequence,
	contributorId: string,
): Promise<Result<SequenceProgress>> => {
	try {
		const steps = emailSequences[sequence];
		const rows = await mailRepository.findSentEmailsOfContributor(
			contributorId,
			steps.map((step) => step.type),
		);
		const started = rows.length > 0;
		const startableResult = started ? resultOk(false) : await canStartSequence(sequence, contributorId);
		if (!startableResult.success) {
			return resultFail(startableResult.error);
		}

		return resultOk({
			enabled: sequencesEnabled(),
			total: steps.length,
			started,
			startable: startableResult.data,
			sent: rows.filter(isSent).length,
			pending: rows.filter(isPending).length,
			resumable: rows.filter((row) => isUnsent(row) && !isPending(row)).length,
		});
	} catch (error) {
		console.error('Could not get sequence progress', { sequence, contributorId, error });

		return resultFail('Could not get sequence progress');
	}
};

export const startContributorSequence = async (
	sequence: EmailSequence,
	contributorId: string,
): Promise<Result<{ scheduled: number }>> => {
	try {
		const contact = await mailRepository.findContactOfContributor(contributorId);
		if (!contact) {
			return resultFail('Contributor not found');
		}

		return enrollInSequence(sequence, { contactId: contact.id });
	} catch (error) {
		console.error('Could not start sequence', { sequence, contributorId, error });

		return resultFail('Could not start sequence');
	}
};

export const stopContributorSequence = async (sequence: EmailSequence, contributorId: string): Promise<Result<void>> => {
	try {
		await mailRepository.updateScheduledSentEmailsOfContributorToSkipped(
			contributorId,
			emailSequences[sequence].map((step) => step.type),
			'Stopped in the dashboard',
		);

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not stop sequence', { sequence, contributorId, error });

		return resultFail('Could not stop sequence');
	}
};

// The emails not sent yet start again from now, with the same gaps between them as before, also to the last
// email that went out: a dispatch may have sent one just before. After an unsubscribe through an email link
// they are still scheduled until the next dispatch skips them.
export const resumeContributorSequence = async (
	sequence: EmailSequence,
	contributorId: string,
): Promise<Result<{ scheduled: number }>> => {
	if (!sequencesEnabled()) {
		return resultOk({ scheduled: 0 });
	}

	try {
		const steps = emailSequences[sequence];
		const rows = await mailRepository.findSentEmailsOfContributor(
			contributorId,
			steps.map((step) => step.type),
		);
		const remaining = steps.flatMap((step) => {
			const row = rows.find((candidate) => candidate.type === step.type);

			return row && isUnsent(row) ? [{ id: row.id, step }] : [];
		});
		if (remaining.length === 0) {
			return resultOk({ scheduled: 0 });
		}

		const now = Date.now();
		const firstDelay = remaining[0].step.delayMinutes;
		const earliestStarts = steps.flatMap((step) => {
			const row = rows.find((candidate) => candidate.type === step.type);
			if (!row || step.delayMinutes >= firstDelay || !(isSent(row) || row.status === 'queued')) {
				return [];
			}
			const sentAt = isSent(row) ? row.sentAt.getTime() : now;

			return [sentAt + (firstDelay - step.delayMinutes) * 60 * 1000];
		});
		const start = Math.max(now, ...earliestStarts);
		const updated = await mailRepository.updateUnsentEmailsToScheduled(
			remaining.map(({ id, step }) => ({
				id,
				scheduledFor: new Date(start + (step.delayMinutes - firstDelay) * 60 * 1000),
			})),
		);

		return resultOk({ scheduled: updated.reduce((sum, result) => sum + result.count, 0) });
	} catch (error) {
		console.error('Could not resume sequence', { sequence, contributorId, error });

		return resultFail('Could not resume sequence');
	}
};

// Sends what is due, skips what no longer applies and retries what failed. Safe to run in parallel:
// each row is claimed before it is sent.
export const dispatchScheduledNotifications = async (): Promise<Result<Record<DispatchOutcome, number>>> => {
	// Kept outside the try: once failed, these rows are never picked up again, so a later error must not lose them.
	let expired: { id: string }[] = [];
	const lastAttemptFailedIds: string[] = [];
	try {
		const now = new Date();
		// A run that died after claiming a row left it queued, maybe after SendGrid accepted the email. It ends as
		// failed and is never sent again, so nobody gets it twice.
		expired = await mailRepository.updateStaleClaimsToFailed(new Date(now.getTime() - STALE_QUEUED_MS));
		const dueSentEmails = await mailRepository.findDueSentEmails(now, maxAttempts, batchSize);

		const counts = { sent: 0, skipped: 0, failed: 0, claimed: 0 };
		for (const sentEmail of dueSentEmails) {
			if (Date.now() - now.getTime() > timeBudgetMs) {
				break;
			}
			const outcome = await dispatch(sentEmail, now);
			counts[outcome] += 1;
			if (outcome === 'failed' && sentEmail.attempts + 1 >= maxAttempts) {
				lastAttemptFailedIds.push(sentEmail.id);
			}
		}
		// Only rows the log holds as failed for good: another run may have sent one in the meantime.
		const gaveUp =
			lastAttemptFailedIds.length > 0 ? await mailRepository.findGivenUpSentEmails(lastAttemptFailedIds, maxAttempts) : [];
		// One alert per run: when SendGrid is down, a whole batch gives up at once.
		alertGaveUp({
			failedIds: gaveUp.map(({ id }) => id),
			deliveryUnknownIds: expired.map(({ id }) => id),
			unconfirmedIds: [],
		});

		return resultOk(counts);
	} catch (error) {
		console.error('Could not dispatch scheduled notifications', { error });
		alertGaveUp({ failedIds: [], deliveryUnknownIds: expired.map(({ id }) => id), unconfirmedIds: lastAttemptFailedIds });

		return resultFail('Could not dispatch scheduled notifications');
	}
};

// Unconfirmed: the last attempt failed in this run, but the error came before the log confirmed that no
// other run has sent the email since.
const alertGaveUp = (ids: { failedIds: string[]; deliveryUnknownIds: string[]; unconfirmedIds: string[] }) => {
	const parts: string[] = [];
	if (ids.failedIds.length > 0) {
		parts.push(`${ids.failedIds.length} after ${maxAttempts} failed attempts`);
	}
	if (ids.deliveryUnknownIds.length > 0) {
		parts.push(`${ids.deliveryUnknownIds.length} with unknown delivery`);
	}
	if (ids.unconfirmedIds.length > 0) {
		parts.push(`maybe ${ids.unconfirmedIds.length} after ${maxAttempts} failed attempts`);
	}
	if (parts.length > 0) {
		sendSlackAlert(`Gave up sending scheduled emails: ${parts.join(', ')}`, ids);
	}
};

const sequencesEnabled = () => process.env.WELCOME_SEQUENCES_ENABLED === 'true';

type SequenceRow = Awaited<ReturnType<typeof mailRepository.findSentEmailsOfContributor>>[number];

const sentStatuses = new Set<SentEmailStatus>(['sent', 'deferred', 'delivered', 'opened', 'spam_reported']);
const unsentStatuses = new Set<SentEmailStatus>(['scheduled', 'failed', 'skipped']);

// SendGrid accepted a queued row with a message ID, only the write of its status failed.
const isSent = (row: SequenceRow) =>
	sentStatuses.has(row.status) || (row.status === 'queued' && row.providerMessageId !== null);

// A failed row without scheduledFor has an unknown delivery and is never sent again.
const isUnsent = (row: SequenceRow) => unsentStatuses.has(row.status) && row.scheduledFor !== null;

// Goes out without anyone doing something: a failed row is retried until it runs out of attempts.
const isPending = (row: SequenceRow) =>
	(row.status === 'queued' && row.providerMessageId === null) ||
	row.status === 'scheduled' ||
	(row.status === 'failed' && row.scheduledFor !== null && row.attempts < maxAttempts);

const canStartSequence = async (sequence: EmailSequence, contributorId: string): Promise<Result<boolean>> => {
	const contact = await mailRepository.findContactOfContributor(contributorId);
	if (!contact?.email) {
		return resultOk(false);
	}

	return sequenceConditions[emailSequences[sequence][0].condition]({ toEmail: contact.email, contactId: contact.id });
};

const maxAttempts = 5;
const batchSize = 50;
// Stops a minute before the route's maxDuration. A run killed mid-send leaves the row queued with its
// delivery unknown, and such a row is never sent again.
const timeBudgetMs = 4 * 60 * 1000;
const retryBaseMs = 15 * 60 * 1000;
// Two donations can succeed together although created this far apart: Stripe confirms a bank debit up to
// 14 days after the charge was created.
const parallelSuccessWindowMs = 14 * 24 * 60 * 60 * 1000;

// The linked contact still matches after the person changes their email address. Only an address
// without a contact is matched by email.
type SequencePerson = { toEmail: string; contactId: string | null };

const hasContributions = (person: SequencePerson, statuses: ContributionStatus[]) =>
	person.contactId
		? hasContributionsByContactId(person.contactId, statuses)
		: hasContributionsByEmail(person.toEmail, statuses);

const sequenceConditions: Record<SequenceCondition, (person: SequencePerson) => Promise<Result<boolean>>> = {
	// A pending contribution is an announced bank transfer: that person is not asked to donate either.
	'has-not-donated': async (person) => {
		const result = await hasContributions(person, [ContributionStatus.pending, ContributionStatus.succeeded]);

		return result.success ? resultOk(!result.data) : result;
	},
	'has-donated': (person) => hasContributions(person, [ContributionStatus.succeeded]),
};

const skipReasons: Record<SequenceCondition, string> = {
	'has-not-donated': 'Has donated since the signup',
	'has-donated': 'Has no successful donation',
};

const resolveSequenceReceiver = async (to: SequenceReceiver) => {
	if ('contactId' in to) {
		const contact = await mailRepository.findContactEmailAndLanguage(to.contactId);
		if (!contact?.email) {
			return null;
		}

		// The first name is read from the contact when each email is sent.
		return { email: contact.email, language: contact.language, firstName: null, contactId: to.contactId };
	}

	// Two contacts may share the address in another case. Then no contact is linked, and the conditions
	// check the contributions of all of them by address.
	const contacts = await mailRepository.findContactIdsByEmail(to.email, 2);

	return { ...to, contactId: contacts.length === 1 ? contacts[0].id : null };
};

const findSequenceStep = (type: string | null) => {
	for (const steps of Object.values(emailSequences)) {
		const step = steps.find((candidate) => candidate.type === type);
		if (step) {
			return { step, types: steps.map((candidate) => candidate.type) };
		}
	}

	return null;
};

const retryAt = (sentEmail: DueSentEmail) => new Date(Date.now() + retryBaseMs * 2 ** sentEmail.attempts);

// A failure before the claim counts as an attempt too, so a lasting error ends in the alert.
// After a claim the send itself has written the failure, and this changes nothing.
const scheduleRetry = async (sentEmail: DueSentEmail, errorMessage: string, checkedAt: Date) => {
	await mailRepository.updateSentEmailForRetry(sentEmail, { scheduledFor: retryAt(sentEmail), errorMessage }, checkedAt);
};

// checkedAt is when the batch was read, so a series resumed since then keeps its new schedule.
const dispatch = async (sentEmail: DueSentEmail, checkedAt: Date): Promise<DispatchOutcome> => {
	try {
		const sequenceStep = findSequenceStep(sentEmail.type);
		if (!sequenceStep) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, [], 'Not part of a sequence', checkedAt);

			return 'skipped';
		}

		const { step, types } = sequenceStep;
		const conditionResult = await sequenceConditions[step.condition](sentEmail);
		if (!conditionResult.success) {
			await scheduleRetry(sentEmail, conditionResult.error, checkedAt);

			return 'failed';
		}
		if (!conditionResult.data) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, skipReasons[step.condition], checkedAt);

			return 'skipped';
		}

		// The contact may have got a language and a name since the enrollment, e.g. in the donation onboarding,
		// or a new email address.
		const stored = scheduledEmailDataSchema.safeParse(sentEmail.data);
		const storedFirstName = stored.success ? stored.data.firstName : null;
		const firstName = [sentEmail.contact?.firstName.trim(), storedFirstName].find(Boolean) ?? null;
		const sendResult = await sendScheduledNotification(
			{ id: sentEmail.id, attempts: sentEmail.attempts, retryAt: retryAt(sentEmail) },
			{ type: step.type, data: { firstName } },
			{
				email: sentEmail.contact?.email ?? sentEmail.toEmail,
				language: sentEmail.contact?.language ?? sentEmail.language,
			},
		);
		if (!sendResult.success) {
			await scheduleRetry(sentEmail, sendResult.error, checkedAt);

			return 'failed';
		}
		if (sendResult.data === 'unsubscribed') {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, 'Unsubscribed from these emails', checkedAt);

			return 'skipped';
		}

		return sendResult.data;
	} catch (error) {
		console.error('Could not dispatch scheduled notification', { sentEmailId: sentEmail.id, error });
		try {
			await scheduleRetry(sentEmail, 'Could not dispatch scheduled notification', checkedAt);
		} catch (retryError) {
			console.error('Could not schedule a retry', { sentEmailId: sentEmail.id, error: retryError });
		}

		return 'failed';
	}
};
