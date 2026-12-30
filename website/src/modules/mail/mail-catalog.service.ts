import type { SentEmailStatus } from '@/generated/prisma/enums';
import { listSendgridAutomations, type SendgridAutomation } from '@/integrations/sendgrid/sendgrid-automations.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { parseCommaSeparatedList } from '@/lib/utils/string-utils';
import { isAdmin } from '@/modules/users/user.service';
import { renderNotification } from './mail-templates.service';
import * as mailRepository from './mail.repository';
import type { SendTestEmailInput } from './mail.schemas';
import { sendTestNotification } from './mail.service';
import {
	emailSequenceDescriptions,
	emailSequences,
	notificationTypes,
	otherEmails,
	sequenceConditionDescriptions,
	unsubscribeGroupNames,
	type EmailAutomationView,
	type EmailCatalogDetail,
	type EmailCatalogEntry,
	type EmailLanguage,
	type EmailPreview,
	type EmailSequence,
	type EmailSequenceOverviewStep,
	type EmailSequencesOverview,
	type NotificationContent,
	type NotificationType,
	type RenderedEmail,
} from './mail.types';

export const getEmailCatalog = async (userId: string): Promise<Result<EmailCatalogEntry[]>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		return resultOk(await buildCatalog());
	} catch (error) {
		console.error('Could not build email catalog', { userId, error });

		return resultFail('Could not load emails');
	}
};

export const getEmailCatalogDetail = async (
	userId: string,
	key: string,
	language?: string,
): Promise<Result<EmailCatalogDetail>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const entry = (await buildCatalog()).find((candidate) => candidate.key === key);
		if (!entry) {
			return resultFail('Email not found', 404);
		}

		if (!isNotificationType(key)) {
			return resultOk({ ...entry, from: null, unsubscribeGroup: null, receivers: [], preview: null, previewError: null });
		}

		const definition = notificationTypes[key];
		const isStaffEmail = 'recipientsEnv' in definition;
		const receivers = isStaffEmail ? parseCommaSeparatedList(process.env[definition.recipientsEnv]) : [];
		const previewLanguage = pickLanguage(definition.languages, language);
		const renderResult = await renderNotification(notificationSamples[key], previewLanguage, 'preview');
		const from =
			'sender' in definition
				? `${definition.sender.name} <${definition.sender.email}>`
				: (process.env.SENDGRID_FROM_EMAIL?.trim() ?? '');

		return resultOk({
			...entry,
			from: from || null,
			unsubscribeGroup:
				'unsubscribeGroupEnv' in definition ? describeUnsubscribeGroup(definition.unsubscribeGroupEnv) : 'None',
			receivers,
			preview: renderResult.success
				? toPreview(renderResult.data, previewLanguage, from, isStaffEmail ? receivers : [sampleReceiver])
				: null,
			previewError: renderResult.success ? null : renderResult.error,
		});
	} catch (error) {
		console.error('Could not load email', { userId, key, error });

		return resultFail('Could not load email');
	}
};

// Sends the preview with its sample data, so reviewers can check an email in their own mail client.
export const sendTestEmail = async (userId: string, input: SendTestEmailInput): Promise<Result<void>> => {
	const isAdminResult = await isAdmin(userId);
	if (!isAdminResult.success) {
		return resultFail(isAdminResult.error);
	}
	if (!isNotificationType(input.key)) {
		return resultFail('Email not found', 404);
	}

	const definition = notificationTypes[input.key];
	const language = pickLanguage(definition.languages, input.language);
	// Logged before sending, so an email SendGrid accepted is attributed even if the request dies right after.
	console.info('Sending test email', { userId, key: input.key, language, toEmail: input.email });

	return sendTestNotification(notificationSamples[input.key], { email: input.email, language });
};

export const getEmailSequencesOverview = async (userId: string): Promise<Result<EmailSequencesOverview>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const counts = await mailRepository.groupSentEmailCountsByTypeAndStatus([...sequenceTypes]);
		const countsFor = (type: string) => {
			const stepCounts = { scheduled: 0, sent: 0, skipped: 0, failed: 0 };
			for (const row of counts) {
				if (row.type === type) {
					stepCounts[sequenceCountStatus[row.status]] += row._count._all;
				}
			}

			return stepCounts;
		};

		const sequences = Object.keys(emailSequences)
			.filter(isEmailSequence)
			.map((key) => {
				const steps = emailSequences[key];
				const { sender } = notificationTypes[steps[0].type];

				return {
					key,
					...emailSequenceDescriptions[key],
					sender: `${sender.name} <${sender.email}>`,
					steps: steps.map((step) => {
						const definition = notificationTypes[step.type];
						const condition = sequenceConditionDescriptions[step.condition];

						return {
							type: step.type,
							name: definition.name,
							delay: formatSequenceDelay(step.delayMinutes),
							condition: condition.label,
							stopsWhen: [
								condition.stopsWhen,
								...('unsubscribeGroupEnv' in definition
									? [`Unsubscribes from the SendGrid group in ${definition.unsubscribeGroupEnv}`]
									: []),
							],
							counts: countsFor(step.type),
						};
					}),
				};
			});

		return resultOk({ enrollmentEnabled: process.env.WELCOME_SEQUENCES_ENABLED === 'true', sequences });
	} catch (error) {
		console.error('Could not build email sequences overview', { userId, error });

		return resultFail('Could not load email series');
	}
};

// Session-free, so it can be cached: automation names and subjects are what newsletter contacts receive anyway.
export const getEmailAutomations = async (key: string): Promise<Result<EmailAutomationView[]>> => {
	const automationNames = otherEmails.find((email) => email.key === key)?.sendgridAutomations ?? [];
	if (automationNames.length === 0) {
		return resultOk([]);
	}

	const automationsResult = await listSendgridAutomations(automationNames);
	if (!automationsResult.success) {
		return resultFail(automationsResult.error);
	}

	return resultOk(automationsResult.data.map(toAutomationView));
};

const problemStatuses: SentEmailStatus[] = ['failed', 'bounced', 'dropped', 'spam_reported'];
const problemWindowDays = 30;

const buildCatalog = async (): Promise<EmailCatalogEntry[]> => {
	const problemsSince = new Date(Date.now() - problemWindowDays * 24 * 60 * 60 * 1000);
	const { totals, problems } = await mailRepository.groupSentEmailCountsByType(problemStatuses, problemsSince);

	const live = Object.entries(notificationTypes).map(([key, definition]) => {
		const total = totals.find((row) => row.type === key);
		// Until the go-live the welcome series are built, but nobody is enrolled (see enrollInSequence).
		const status: EmailCatalogEntry['status'] =
			sequenceTypes.has(key) && process.env.WELCOME_SEQUENCES_ENABLED !== 'true' ? 'planned' : 'live';

		return {
			key,
			name: definition.name,
			description: definition.description,
			trigger: sequenceTriggers.get(key) ?? ('trigger' in definition ? definition.trigger : ''),
			audience: definition.audience,
			category: definition.category,
			languages: englishFirst(definition.languages),
			status,
			source: 'Code',
			sentCount: total?._count._all ?? 0,
			problemCount30Days: problems.find((row) => row.type === key)?._count._all ?? 0,
			lastSentAt: total?._max.sentAt ?? null,
		};
	});
	const other = otherEmails.map((email) => ({
		...email,
		languages: englishFirst(email.languages),
		sentCount: null,
		problemCount30Days: null,
		lastSentAt: null,
	}));

	return [...live, ...other];
};

const isNotificationType = (key: string): key is NotificationType => Object.hasOwn(notificationTypes, key);

// The email goes through the group whose id is in the environment, so show that id or that it is missing.
const describeUnsubscribeGroup = (env: keyof typeof unsubscribeGroupNames) => {
	const groupId = Number(process.env[env]);

	return Number.isInteger(groupId) && groupId > 0
		? `${unsubscribeGroupNames[env]} (id ${groupId})`
		: `${unsubscribeGroupNames[env]} (${env} not set)`;
};

// The team reviews in English, so the admin lists it first and opens the preview in it.
const englishFirst = (languages: readonly string[]) =>
	[...languages].sort((a, b) => Number(b === 'en') - Number(a === 'en'));

const pickLanguage = <Language extends EmailLanguage>(
	languages: readonly [Language, ...Language[]],
	requested?: string,
): Language =>
	languages.find((candidate) => candidate === requested) ??
	languages.find((candidate) => candidate === 'en') ??
	languages[0];

const sequenceTypes = new Set<string>(Object.values(emailSequences).flatMap((steps) => steps.map(({ type }) => type)));

const isEmailSequence = (key: string): key is EmailSequence => Object.hasOwn(emailSequences, key);

// Every status after the hand-over to SendGrid counts as sent, bounces included: those show up in the catalog's problems.
const sequenceCountStatus = {
	scheduled: 'scheduled',
	queued: 'scheduled',
	failed: 'failed',
	skipped: 'skipped',
	sent: 'sent',
	deferred: 'sent',
	delivered: 'sent',
	opened: 'sent',
	bounced: 'sent',
	dropped: 'sent',
	spam_reported: 'sent',
} as const satisfies Record<SentEmailStatus, keyof EmailSequenceOverviewStep['counts']>;

const minutesPerDay = 24 * 60;

const formatSequenceDelay = (minutes: number) => {
	if (minutes === 0) {
		return 'Immediately';
	}
	if (minutes % minutesPerDay === 0) {
		return `Day ${minutes / minutesPerDay}`;
	}
	if (minutes % 60 === 0) {
		return minutes === 60 ? '1 hour' : `${minutes / 60} hours`;
	}

	return `${minutes} minutes`;
};

const formatSequenceTrigger = (minutes: number, startEvent: string) => {
	if (minutes === 0) {
		return `Right after ${startEvent}`;
	}
	const [amount, unit] = (() => {
		if (minutes % minutesPerDay === 0) {
			return [minutes / minutesPerDay, 'day'];
		}
		if (minutes % 60 === 0) {
			return [minutes / 60, 'hour'];
		}

		return [minutes, 'minute'];
	})();

	return `${amount} ${unit}${amount === 1 ? '' : 's'} after ${startEvent}`;
};

// Built from the delays, so the catalog always shows when each email of a series really goes out.
const sequenceTriggers = new Map<string, string>(
	Object.keys(emailSequences)
		.filter(isEmailSequence)
		.flatMap((key) =>
			emailSequences[key].map((step) => [
				step.type,
				formatSequenceTrigger(step.delayMinutes, emailSequenceDescriptions[key].startEvent),
			]),
		),
);

const toPreview = (email: RenderedEmail, language: EmailLanguage, from: string, receivers: string[]): EmailPreview => ({
	from,
	to: receivers.join(', '),
	subject: email.subject,
	body: email.text,
	html: email.html ?? null,
	language,
});

const toAutomationView = (automation: SendgridAutomation): EmailAutomationView => ({
	name: automation.name,
	status: automation.status,
	steps: automation.steps.map((step, index) => ({
		number: index + 1,
		delay: formatDelay(step.sendTiming),
		subject: step.subject,
	})),
});

const formatDelay = (duration: string) => {
	const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(duration);
	if (!match) {
		return duration;
	}
	const [days, hours, minutes] = match.slice(1).map((part) => Number(part ?? 0));
	const parts = [
		days ? `${days} ${days === 1 ? 'day' : 'days'}` : '',
		hours ? `${hours} h` : '',
		minutes ? `${minutes} min` : '',
	].filter(Boolean);

	return parts.length === 0 ? 'Immediately' : `${parts.join(' ')} after the previous email`;
};

const sampleCampaign = {
	id: 'sample-campaign',
	slug: 'run-for-sierra-leone',
	title: 'Run for Sierra Leone',
	storyId: 123456,
};

const sampleStats = {
	recipients: { active: 120, former: 8, suspended: 2, future: 15 },
	candidates: 40,
	payouts: { total: 118, confirmed: 110, contested: 2, failed: 1 },
};

// Shown as previews in the portal; every type needs one.
const notificationSamples: { [Type in NotificationType]: Extract<NotificationContent, { type: Type }> } = {
	'monthly-summary': {
		type: 'monthly-summary',
		data: {
			period: { from: new Date('2026-10-01T00:00:00.000Z'), to: new Date('2026-11-01T00:00:00.000Z') },
			moneyIn: { amountChf: 42300, count: 128 },
			moneyOut: { amountChf: 31800, count: 96 },
			new: { contributors: 14, campaigns: 2, programs: 1, recipients: 8 },
			stats: {
				overall: sampleStats,
				countries: { SL: sampleStats },
				localPartners: [{ name: 'Sample Partner', countryIsoCodes: ['SL'], programs: 2, stats: sampleStats }],
			},
		},
	},
	'campaign-created': {
		type: 'campaign-created',
		data: {
			...sampleCampaign,
			creatorName: 'Alex Creator',
			goal: 5000,
			currency: 'CHF',
			// The email counts the days left, so a fixed date would run into the past.
			endDate: new Date(Date.now() + 100 * 24 * 60 * 60 * 1000),
			public: true,
			hasAccount: false,
		},
	},
	'campaign-edited': {
		type: 'campaign-edited',
		data: {
			...sampleCampaign,
			editorName: 'Alex Creator',
			changedFields: ['title', 'description', 'goal'],
			hadUnpublishedChanges: false,
		},
	},
	'magic-login-link': { type: 'magic-login-link', data: { loginUrl: 'https://socialincome.org/login' } },
	'newsletter-welcome-1': { type: 'newsletter-welcome-1', data: { firstName: 'Lea' } },
	'newsletter-welcome-2': { type: 'newsletter-welcome-2', data: { firstName: 'Lea' } },
	'newsletter-welcome-3': { type: 'newsletter-welcome-3', data: { firstName: 'Lea' } },
	'newsletter-welcome-4': { type: 'newsletter-welcome-4', data: { firstName: 'Lea' } },
	'donor-welcome-1': { type: 'donor-welcome-1', data: { firstName: 'Lea' } },
	'donor-welcome-2': { type: 'donor-welcome-2', data: { firstName: 'Lea' } },
	'donor-welcome-3': { type: 'donor-welcome-3', data: { firstName: 'Lea' } },
	'donor-welcome-4': { type: 'donor-welcome-4', data: { firstName: 'Lea' } },
};

const sampleReceiver = 'lea@example.com';
