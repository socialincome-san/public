import { ContributionStatus } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import {
	hasContributionsByContactId,
	hasContributionsByEmail,
	hasSucceededContributionsBefore,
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
	if (process.env.WELCOME_SEQUENCES_ENABLED !== 'true') {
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

		const enrolledAt = Date.now();
		const created = await mailRepository.createScheduledSentEmails(
			steps.map((step) => ({
				toEmail: receiver.email,
				fromEmail: notificationTypes[step.type].sender.email,
				language: receiver.language,
				contactId: receiver.contactId,
				type: step.type,
				scheduledFor: new Date(enrolledAt + step.delayMinutes * 60 * 1000),
				idempotencyKey: `sequence:${step.type}:${receiver.email.toLowerCase()}`,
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
// before gets it for a later one. The donation itself is left out by its id, because the bank import
// only knows the time of its payment event, which can lie after the contribution's own.
export const enrollFirstTimeDonor = async (
	contributor: { id: string; contactId: string },
	contribution: { id: string; createdAt: Date },
): Promise<Result<{ scheduled: number }>> => {
	const earlierResult = await hasSucceededContributionsBefore(contributor.id, contribution.createdAt, contribution.id);
	if (!earlierResult.success) {
		return resultFail(earlierResult.error);
	}
	if (earlierResult.data) {
		return resultOk({ scheduled: 0 });
	}

	return enrollInSequence('donor-welcome', { contactId: contributor.contactId });
};

// Sends what is due, skips what no longer applies and retries what failed. Safe to run in parallel:
// each row is claimed before it is sent.
export const dispatchScheduledNotifications = async (): Promise<Result<Record<DispatchOutcome, number>>> => {
	try {
		const now = new Date();
		const staleQueuedBefore = new Date(now.getTime() - STALE_QUEUED_MS);
		// A run that died after claiming the last attempt left its row queued, and the due query no longer
		// takes it. It ends as failed, never with a sixth send.
		const expired = await mailRepository.updateExhaustedStaleClaimsToFailed(staleQueuedBefore, maxAttempts);
		const dueSentEmails = await mailRepository.findDueSentEmails(now, staleQueuedBefore, maxAttempts, batchSize);

		const counts = { sent: 0, skipped: 0, failed: 0, claimed: 0 };
		const lastAttemptFailedIds: string[] = [];
		for (const sentEmail of dueSentEmails) {
			if (Date.now() - now.getTime() > timeBudgetMs) {
				break;
			}
			const outcome = await dispatch(sentEmail);
			counts[outcome] += 1;
			if (outcome === 'failed' && sentEmail.attempts + 1 >= maxAttempts) {
				lastAttemptFailedIds.push(sentEmail.id);
			}
		}
		// Only rows the log holds as failed for good: another run may have sent one in the meantime.
		const gaveUp =
			lastAttemptFailedIds.length > 0 ? await mailRepository.findGivenUpSentEmails(lastAttemptFailedIds, maxAttempts) : [];
		const gaveUpIds = [...expired, ...gaveUp].map(({ id }) => id);
		// One alert per run: when SendGrid is down, a whole batch gives up at once.
		if (gaveUpIds.length > 0) {
			sendSlackAlert(`Gave up sending ${gaveUpIds.length} scheduled emails after ${maxAttempts} attempts`, {
				sentEmailIds: gaveUpIds,
			});
		}

		return resultOk(counts);
	} catch (error) {
		console.error('Could not dispatch scheduled notifications', { error });

		return resultFail('Could not dispatch scheduled notifications');
	}
};

const maxAttempts = 5;
const batchSize = 50;
// Stops a minute before the route's maxDuration. A run killed after SendGrid accepted an email but before
// it was logged leaves the row queued, and the next run would send it again.
const timeBudgetMs = 4 * 60 * 1000;
const retryBaseMs = 15 * 60 * 1000;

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

	const contact = await mailRepository.findContactIdByEmail(to.email);

	return { ...to, contactId: contact?.id ?? null };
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
const scheduleRetry = async (sentEmail: DueSentEmail, staleQueuedBefore: Date, errorMessage: string) => {
	await mailRepository.updateSentEmailForRetry(sentEmail, staleQueuedBefore, {
		scheduledFor: retryAt(sentEmail),
		errorMessage,
	});
};

const dispatch = async (sentEmail: DueSentEmail): Promise<DispatchOutcome> => {
	const staleQueuedBefore = new Date(Date.now() - STALE_QUEUED_MS);
	try {
		const sequenceStep = findSequenceStep(sentEmail.type);
		if (!sequenceStep) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, [], 'Not part of a sequence', staleQueuedBefore);

			return 'skipped';
		}

		const { step, types } = sequenceStep;
		const conditionResult = await sequenceConditions[step.condition](sentEmail);
		if (!conditionResult.success) {
			await scheduleRetry(sentEmail, staleQueuedBefore, conditionResult.error);

			return 'failed';
		}
		if (!conditionResult.data) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, skipReasons[step.condition], staleQueuedBefore);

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
			await scheduleRetry(sentEmail, staleQueuedBefore, sendResult.error);

			return 'failed';
		}
		if (sendResult.data === 'unsubscribed') {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, 'Unsubscribed from these emails', staleQueuedBefore);

			return 'skipped';
		}

		return sendResult.data;
	} catch (error) {
		console.error('Could not dispatch scheduled notification', { sentEmailId: sentEmail.id, error });
		try {
			await scheduleRetry(sentEmail, staleQueuedBefore, 'Could not dispatch scheduled notification');
		} catch (retryError) {
			console.error('Could not schedule a retry', { sentEmailId: sentEmail.id, error: retryError });
		}

		return 'failed';
	}
};
