import { ContributionStatus } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { hasContributionsByEmail, hasSucceededContributionsBefore } from '@/modules/contributions/contribution.service';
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

type DispatchOutcome = 'sent' | 'skipped' | 'failed';

type DueSentEmail = Awaited<ReturnType<typeof mailRepository.findDueSentEmails>>[number];

// Plans every email of the sequence for one person. Nobody is enrolled twice in the same sequence.
export const enrollInSequence = async (
	sequence: EmailSequence,
	to: SequenceReceiver,
): Promise<Result<{ scheduled: number }>> => {
	try {
		const receiver = await resolveSequenceReceiver(to);
		if (!receiver) {
			console.warn('Contact has no email address', { sequence });

			return resultFail('Contact has no email address');
		}

		const steps = emailSequences[sequence];
		const conditionResult = await sequenceConditions[steps[0].condition](receiver.email);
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
// before gets it for a later one.
export const enrollFirstTimeDonor = async (
	contributor: { id: string; contactId: string },
	contributionCreatedAt: Date,
): Promise<Result<{ scheduled: number }>> => {
	const earlierResult = await hasSucceededContributionsBefore(contributor.id, contributionCreatedAt);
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
		const dueSentEmails = await mailRepository.findDueSentEmails(
			now,
			new Date(now.getTime() - STALE_QUEUED_MS),
			maxAttempts,
			batchSize,
		);

		const counts = { sent: 0, skipped: 0, failed: 0 };
		for (const sentEmail of dueSentEmails) {
			counts[await dispatch(sentEmail)] += 1;
		}

		return resultOk(counts);
	} catch (error) {
		console.error('Could not dispatch scheduled notifications', { error });

		return resultFail('Could not dispatch scheduled notifications');
	}
};

const maxAttempts = 5;
const batchSize = 50;
const retryBaseMs = 15 * 60 * 1000;

const sequenceConditions: Record<SequenceCondition, (email: string) => Promise<Result<boolean>>> = {
	// A pending contribution is an announced bank transfer: that person is not asked to donate either.
	'has-not-donated': async (email) => {
		const result = await hasContributionsByEmail(email, [ContributionStatus.pending, ContributionStatus.succeeded]);

		return result.success ? resultOk(!result.data) : result;
	},
	'has-donated': (email) => hasContributionsByEmail(email, [ContributionStatus.succeeded]),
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

const dispatch = async (sentEmail: DueSentEmail): Promise<DispatchOutcome> => {
	try {
		const sequenceStep = findSequenceStep(sentEmail.type);
		if (!sequenceStep) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, [], 'Not part of a sequence');

			return 'skipped';
		}

		const { step, types } = sequenceStep;
		const conditionResult = await sequenceConditions[step.condition](sentEmail.toEmail);
		if (!conditionResult.success) {
			return 'failed';
		}
		if (!conditionResult.data) {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, skipReasons[step.condition]);

			return 'skipped';
		}

		// The contact may have got a language and a name since the enrollment, e.g. in the donation onboarding.
		const stored = scheduledEmailDataSchema.safeParse(sentEmail.data);
		const storedFirstName = stored.success ? stored.data.firstName : null;
		const firstName = [sentEmail.contact?.firstName.trim(), storedFirstName].find(Boolean) ?? null;
		const sendResult = await sendScheduledNotification(
			sentEmail.id,
			{ type: step.type, data: { firstName } },
			{ email: sentEmail.toEmail, language: sentEmail.contact?.language ?? sentEmail.language },
		);
		if (!sendResult.success) {
			const attempts = sentEmail.attempts + 1;
			await mailRepository.updateSentEmailForRetry(sentEmail.id, {
				scheduledFor: new Date(Date.now() + retryBaseMs * 2 ** sentEmail.attempts),
				errorMessage: sendResult.error,
			});
			if (attempts >= maxAttempts) {
				sendSlackAlert(`Gave up sending ${step.type} after ${attempts} attempts`, { sentEmailId: sentEmail.id });
			}

			return 'failed';
		}
		if (sendResult.data === 'unsubscribed') {
			await mailRepository.updateSentEmailsToSkipped(sentEmail, types, 'Unsubscribed from these emails');

			return 'skipped';
		}

		return sendResult.data;
	} catch (error) {
		console.error('Could not dispatch scheduled notification', { sentEmailId: sentEmail.id, error });

		return 'failed';
	}
};
