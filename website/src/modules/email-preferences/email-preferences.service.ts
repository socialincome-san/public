import {
	getSendgridSuppressedGroupIds,
	setSendgridGroupSuppression,
} from '@/integrations/sendgrid/sendgrid-subscription.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import type { ContributorSession } from '@/modules/contributors/contributor.types';
import {
	getContributorSequenceProgress,
	resumeContributorSequence,
	startContributorSequence,
	stopContributorSequence,
} from '@/modules/mail/mail-sequences.service';
import type { SequenceProgress } from '@/modules/mail/mail.types';
import {
	getActiveNewsletterSubscription,
	subscribeToNewsletter,
	toNewsletterLanguage,
	unsubscribeFromNewsletter,
} from '@/modules/newsletter/newsletter.service';
import type { EmailPreferenceChange, EmailPreferences, WelcomeSeriesState } from './email-preferences.types';

// Everyone in the dashboard has donated, so the welcome series they can see is the donor series.
const welcomeSequence = 'donor-welcome';

export const getEmailPreferences = async (contributor: ContributorSession): Promise<Result<EmailPreferences>> => {
	const email = contributor.email;
	if (!email) {
		return resultFail('Email missing in contributor');
	}

	const welcomeGroupId = readGroupId('SENDGRID_WELCOME_GROUP_ID');
	const donationsGroupId = readGroupId('SENDGRID_DONATIONS_GROUP_ID');
	const [newsletterResult, suppressedResult, progressResult] = await Promise.all([
		getActiveNewsletterSubscription(email),
		welcomeGroupId || donationsGroupId ? getSendgridSuppressedGroupIds(email) : Promise.resolve(resultOk([])),
		getContributorSequenceProgress(welcomeSequence, contributor.id),
	]);
	if (!newsletterResult.success || !suppressedResult.success || !progressResult.success) {
		return resultFail('Could not get email preferences');
	}

	const suppressed = suppressedResult.data;
	const progress = progressResult.data;

	return resultOk({
		email,
		newsletter: { subscribed: newsletterResult.data?.status === 'subscribed' },
		welcome:
			welcomeGroupId && progress.enabled
				? {
						state: toWelcomeState(progress, suppressed.includes(welcomeGroupId)),
						received: progress.sent,
						total: progress.total,
					}
				: null,
		donations: donationsGroupId ? { subscribed: !suppressed.includes(donationsGroupId) } : null,
	});
};

export const changeEmailPreference = async (
	contributor: ContributorSession,
	change: EmailPreferenceChange,
): Promise<Result<void>> => {
	const email = contributor.email;
	if (!email) {
		return resultFail('Email missing in contributor');
	}

	switch (change) {
		case 'subscribe-newsletter':
			// Someone in the dashboard has donated, so the donor series welcomes them, not the newsletter series.
			return subscribeToNewsletter(
				{
					email,
					firstname: nonEmpty(contributor.firstName),
					lastname: nonEmpty(contributor.lastName),
					language: toNewsletterLanguage(contributor.language),
					country: contributor.country ?? undefined,
					isContributor: true,
				},
				{ welcome: false },
			);
		case 'unsubscribe-newsletter':
			return unsubscribeFromNewsletter(contributor);
		case 'start-welcome':
			return changeWelcome(contributor.id, email, false, startContributorSequence);
		case 'resume-welcome':
			return changeWelcome(contributor.id, email, false, resumeContributorSequence);
		case 'stop-welcome':
			return changeWelcome(contributor.id, email, true, stopContributorSequence);
		case 'subscribe-donations':
			return changeGroup('SENDGRID_DONATIONS_GROUP_ID', email, false);
		case 'unsubscribe-donations':
			return changeGroup('SENDGRID_DONATIONS_GROUP_ID', email, true);
		case 'unsubscribe-all':
			return unsubscribeFromAll(contributor, email);
	}
};

const unsubscribeFromAll = async (contributor: ContributorSession, email: string): Promise<Result<void>> => {
	const newsletterResult = await getActiveNewsletterSubscription(email);
	if (!newsletterResult.success) {
		return resultFail('Could not unsubscribe');
	}

	const results = await Promise.all([
		// Unsubscribing would add someone who never subscribed to the newsletter list.
		newsletterResult.data?.status === 'subscribed'
			? unsubscribeFromNewsletter(contributor)
			: Promise.resolve(resultOk(undefined)),
		readGroupId('SENDGRID_WELCOME_GROUP_ID')
			? changeWelcome(contributor.id, email, true, stopContributorSequence)
			: Promise.resolve(resultOk(undefined)),
		readGroupId('SENDGRID_DONATIONS_GROUP_ID')
			? changeGroup('SENDGRID_DONATIONS_GROUP_ID', email, true)
			: Promise.resolve(resultOk(undefined)),
	]);

	return results.every((result) => result.success) ? resultOk(undefined) : resultFail('Could not unsubscribe');
};

// The group decides what SendGrid sends, so it changes first. The rows only follow it.
const changeWelcome = async (
	contributorId: string,
	email: string,
	suppressed: boolean,
	changeSequence: (sequence: typeof welcomeSequence, contributorId: string) => Promise<Result<unknown>>,
): Promise<Result<void>> => {
	const groupResult = await changeGroup('SENDGRID_WELCOME_GROUP_ID', email, suppressed);
	if (!groupResult.success) {
		return groupResult;
	}

	const sequenceResult = await changeSequence(welcomeSequence, contributorId);

	return sequenceResult.success ? resultOk(undefined) : resultFail('Could not change the welcome series');
};

const changeGroup = async (env: GroupEnv, email: string, suppressed: boolean): Promise<Result<void>> => {
	const groupId = readGroupId(env);
	if (!groupId) {
		return resultFail('Unsubscribe group not set');
	}

	return setSendgridGroupSuppression(email, groupId, suppressed);
};

// The newsletter signup rejects empty names.
const nonEmpty = (value: string | null) => (value?.trim() ? value : undefined);

type GroupEnv = 'SENDGRID_WELCOME_GROUP_ID' | 'SENDGRID_DONATIONS_GROUP_ID';

const readGroupId = (env: GroupEnv) => {
	const groupId = Number(process.env[env]);

	return Number.isInteger(groupId) && groupId > 0 ? groupId : null;
};

// Someone who unsubscribed through the link in an email has rows that the dispatch has not skipped yet.
const toWelcomeState = (progress: SequenceProgress, suppressed: boolean): WelcomeSeriesState => {
	if (!progress.started) {
		return 'not-started';
	}
	if (progress.sent >= progress.total) {
		return 'completed';
	}

	return progress.pending > 0 && !suppressed ? 'running' : 'stopped';
};
