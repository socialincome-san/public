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

// The dashboard is for contributors, so the welcome series they can see is the donor series.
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
	// The newsletter status comes from another SendGrid API, so without it the rest still works.
	if (!suppressedResult.success || !progressResult.success) {
		return resultFail('Could not get email preferences');
	}

	const suppressed = suppressedResult.data;
	const progress = progressResult.data;
	const newsletter = newsletterResult.success ? { subscribed: newsletterResult.data?.status === 'subscribed' } : null;
	const welcomeSubscribed = welcomeGroupId !== null && !suppressed.includes(welcomeGroupId);
	const donationsSubscribed = donationsGroupId !== null && !suppressed.includes(donationsGroupId);
	const welcomeState = toWelcomeState(progress, !welcomeSubscribed);
	// Switched off, the series starts for nobody, but the dispatch still sends what is planned.
	const welcomeShown = progress.enabled ? progress.started || progress.startable : welcomeState === 'running';

	return resultOk({
		email,
		// The welcome group counts whatever the donor series does: it also holds the newsletter series, and a first
		// donation would start the donor series.
		canUnsubscribeFromAll: !newsletter || newsletter.subscribed || donationsSubscribed || welcomeSubscribed,
		newsletter,
		welcome: welcomeGroupId && welcomeShown ? { state: welcomeState, received: progress.sent, total: progress.total } : null,
		donations: donationsGroupId ? { subscribed: donationsSubscribed } : null,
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
			return joinWelcome(contributor.id, email, (progress) => progress.startable, startContributorSequence);
		case 'resume-welcome':
			return joinWelcome(
				contributor.id,
				email,
				(progress) => progress.pending + progress.resumable > 0,
				resumeContributorSequence,
			);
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
	const results = await Promise.all([
		unsubscribeFromNewsletterIfSubscribed(contributor, email),
		readGroupId('SENDGRID_WELCOME_GROUP_ID')
			? changeWelcome(contributor.id, email, true, stopContributorSequence)
			: Promise.resolve(resultOk(undefined)),
		readGroupId('SENDGRID_DONATIONS_GROUP_ID')
			? changeGroup('SENDGRID_DONATIONS_GROUP_ID', email, true)
			: Promise.resolve(resultOk(undefined)),
	]);

	return results.every((result) => result.success) ? resultOk(undefined) : resultFail('Could not unsubscribe');
};

// Unsubscribing would add someone who never subscribed to the newsletter list.
const unsubscribeFromNewsletterIfSubscribed = async (
	contributor: ContributorSession,
	email: string,
): Promise<Result<void>> => {
	const newsletterResult = await getActiveNewsletterSubscription(email);
	if (!newsletterResult.success) {
		return resultFail('Could not unsubscribe');
	}

	return newsletterResult.data?.status === 'subscribed' ? unsubscribeFromNewsletter(contributor) : resultOk(undefined);
};

// Checked before the group changes: the group also holds the newsletter series, so someone who cannot start
// or resume the donor series keeps their unsubscribe.
const joinWelcome = async (
	contributorId: string,
	email: string,
	canJoin: (progress: SequenceProgress) => boolean,
	changeSequence: ChangeSequence,
): Promise<Result<void>> => {
	const progressResult = await getContributorSequenceProgress(welcomeSequence, contributorId);
	if (!progressResult.success || !progressResult.data.enabled || !canJoin(progressResult.data)) {
		return resultFail('Could not change the welcome series');
	}

	return changeWelcome(contributorId, email, false, changeSequence);
};

// The group decides what SendGrid sends, so it changes first. The rows only follow it.
const changeWelcome = async (
	contributorId: string,
	email: string,
	suppressed: boolean,
	changeSequence: ChangeSequence,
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

type ChangeSequence = (sequence: typeof welcomeSequence, contributorId: string) => Promise<Result<unknown>>;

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
	if (progress.pending === 0 && progress.resumable === 0) {
		return 'completed';
	}

	return progress.pending > 0 && !suppressed ? 'running' : 'stopped';
};
