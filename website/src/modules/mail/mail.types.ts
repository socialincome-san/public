import type { SentEmailStatus } from '@/generated/prisma/enums';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { MonthlySummary } from '@/modules/monthly-summaries/monthly-summary.types';

type EmailAudience = 'contributor' | 'subscriber' | 'staff' | 'recipient' | 'partner';
type EmailCategory = 'auth' | 'transactional' | 'marketing' | 'internal';

type EmailDescription = {
	name: string;
	description: string;
	trigger: string;
	audience: EmailAudience;
	category: EmailCategory;
	languages: string[];
};

export const emailLanguages = ['de', 'en', 'fr', 'it'] as const satisfies readonly WebsiteLanguage[];
export type EmailLanguage = (typeof emailLanguages)[number];

type EmailSender = { name: string; email: string };

export const welcomeSender = {
	name: 'Aurélie Schmiedlin (Social Income)',
	email: 'aurelie@socialincome.org',
} as const satisfies EmailSender;

// Names as people see them on the SendGrid unsubscribe page, by the environment variable that holds the group id.
export const unsubscribeGroupNames = {
	SENDGRID_WELCOME_GROUP_ID: 'Welcome Emails',
} as const;

// Marketing emails go through the SendGrid unsubscribe group whose id is in the named environment variable.
const welcomeSeriesEmail = {
	category: 'marketing',
	sender: welcomeSender,
	unsubscribeGroupEnv: 'SENDGRID_WELCOME_GROUP_ID',
} as const;

const newsletterWelcomeEmail = {
	...welcomeSeriesEmail,
	audience: 'subscriber',
} as const;

const donorWelcomeEmail = {
	...welcomeSeriesEmail,
	audience: 'contributor',
} as const;

// Every email the code sends is registered here and shown in the portal
// under Admin › Emails. Staff receivers come from the named comma-separated
// environment variable; every other type is sent to one person, given by the caller.
// Emails in a series have no trigger: the catalog builds it from their delay in emailSequences.
export const notificationTypes = {
	'monthly-summary': {
		name: 'Monthly summary',
		description: 'Money in and out, new contributors, campaigns, programs and recipients, payouts per country and partner.',
		trigger: '1st of every month, for the previous month.',
		audience: 'staff',
		category: 'internal',
		languages: ['en'],
		recipientsEnv: 'MONTHLY_SUMMARY_RECIPIENTS',
	},
	'campaign-created': {
		name: 'Campaign created',
		description: 'Tells staff about a new campaign so they can review and approve it in Storyblok.',
		trigger: 'Right after someone submits a campaign on the website.',
		audience: 'staff',
		category: 'internal',
		languages: ['en'],
		recipientsEnv: 'CAMPAIGN_NOTIFICATION_RECIPIENTS',
	},
	'campaign-edited': {
		name: 'Campaign edited',
		description: 'Lists the fields a contributor changed in their campaign; the changes are live without review.',
		trigger: 'Right after a contributor saves changes to their campaign in the dashboard.',
		audience: 'staff',
		category: 'internal',
		languages: ['en'],
		recipientsEnv: 'CAMPAIGN_NOTIFICATION_RECIPIENTS',
	},
	'newsletter-welcome-1': {
		...newsletterWelcomeEmail,
		name: 'Newsletter welcome 1',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'First of four emails introducing Social Income to new newsletter subscribers who have not donated.',
	},
	'newsletter-welcome-2': {
		...newsletterWelcomeEmail,
		name: 'Newsletter welcome 2',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Second welcome email: four personal reasons to help people in poverty.',
	},
	'newsletter-welcome-3': {
		...newsletterWelcomeEmail,
		name: 'Newsletter welcome 3',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Third welcome email: transparency, the team in Sierra Leone and the volunteers.',
	},
	'newsletter-welcome-4': {
		...newsletterWelcomeEmail,
		name: 'Newsletter welcome 4',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Fourth welcome email: asks for a recurring donation of 1% of the income.',
	},
	'donor-welcome-1': {
		...donorWelcomeEmail,
		name: 'Donor welcome 1',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'First of four emails for new contributors: how a donation reaches a recipient within days.',
	},
	'donor-welcome-2': {
		...donorWelcomeEmail,
		name: 'Donor welcome 2',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Second donor welcome email: the five principles behind low overhead and transparency.',
	},
	'donor-welcome-3': {
		...donorWelcomeEmail,
		name: 'Donor welcome 3',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Third donor welcome email: a recipient in her own words and how recipients are selected.',
	},
	'donor-welcome-4': {
		...donorWelcomeEmail,
		name: 'Donor welcome 4',
		languages: ['de', 'en', 'fr', 'it'],
		description: 'Fourth donor welcome email: ways to get involved and to give 1% of the income every month.',
	},
} as const satisfies Record<
	string,
	Omit<EmailDescription, 'trigger'> & {
		trigger?: string;
		recipientsEnv?: string;
		sender?: EmailSender;
		unsubscribeGroupEnv?: keyof typeof unsubscribeGroupNames;
	}
>;

export type NotificationType = keyof typeof notificationTypes;

export type SequenceCondition = 'has-not-donated' | 'has-donated';

const dayMinutes = 24 * 60;

// A sequence is a series of emails after one event. The delay counts from the enrollment. The condition
// is checked against our contributions when enrolling and again right before each send.
export const emailSequences = {
	'newsletter-welcome': [
		{ type: 'newsletter-welcome-1', delayMinutes: 0, condition: 'has-not-donated' },
		{ type: 'newsletter-welcome-2', delayMinutes: 4 * dayMinutes, condition: 'has-not-donated' },
		{ type: 'newsletter-welcome-3', delayMinutes: 8 * dayMinutes, condition: 'has-not-donated' },
		{ type: 'newsletter-welcome-4', delayMinutes: 12 * dayMinutes, condition: 'has-not-donated' },
	],
	'donor-welcome': [
		// The Stripe webhook enrolls before the onboarding step has stored the language and the first name.
		{ type: 'donor-welcome-1', delayMinutes: 30, condition: 'has-donated' },
		{ type: 'donor-welcome-2', delayMinutes: 2 * dayMinutes, condition: 'has-donated' },
		{ type: 'donor-welcome-3', delayMinutes: 5 * dayMinutes, condition: 'has-donated' },
		{ type: 'donor-welcome-4', delayMinutes: 31 * dayMinutes, condition: 'has-donated' },
	],
} as const satisfies Record<
	string,
	readonly { type: NotificationType; delayMinutes: number; condition: SequenceCondition }[]
>;

export type EmailSequence = keyof typeof emailSequences;

// enabled is false until the go-live, then nothing can be started or resumed. startable: not started yet, and
// the person meets the condition of the series. sent leaves out emails that bounced or were dropped. pending
// goes out by itself, resumable only after a resume. An email with unknown delivery counts as none of them.
export type SequenceProgress = {
	enabled: boolean;
	total: number;
	started: boolean;
	startable: boolean;
	sent: number;
	pending: number;
	resumable: number;
};

// Shown in the portal under Admin › Emails › Series. Keep in step with docs/email-notifications.md, section 3.6.
export const emailSequenceDescriptions = {
	'newsletter-welcome': {
		name: 'Newsletter welcome',
		starts: 'Newsletter signup with an address that is new in SendGrid.',
		startEvent: 'the newsletter signup',
		audience: 'Subscribers who have not donated',
	},
	'donor-welcome': {
		name: 'Donor welcome',
		starts:
			'First successful contribution, from the Stripe charge webhook or the bank file import. Charges older than 14 days and contributions added in the portal start nothing.',
		startEvent: 'the first donation',
		audience: 'New contributors',
	},
} as const satisfies Record<EmailSequence, { name: string; starts: string; startEvent: string; audience: string }>;

// Checked when enrolling and again right before each send. When it no longer holds, the rest of the series is skipped.
export const sequenceConditionDescriptions = {
	'has-not-donated': {
		label: 'Has not donated: no pending or successful contribution',
		stopsWhen: 'Donates or announces a bank transfer',
	},
	'has-donated': {
		label: 'Has donated: at least one successful contribution',
		stopsWhen: 'Has no successful contribution any more',
	},
} as const satisfies Record<SequenceCondition, { label: string; stopsWhen: string }>;

export type EmailSequenceOverviewStep = {
	type: NotificationType;
	name: string;
	delay: string;
	condition: string;
	stopsWhen: string[];
	counts: Record<'scheduled' | 'sent' | 'skipped' | 'failed', number>;
};

export type EmailSequenceOverview = {
	key: EmailSequence;
	name: string;
	starts: string;
	audience: string;
	sender: string;
	steps: EmailSequenceOverviewStep[];
};

export type EmailSequencesOverview = {
	enrollmentEnabled: boolean;
	sequences: EmailSequenceOverview[];
};

type StaffNotificationType = {
	[Type in NotificationType]: (typeof notificationTypes)[Type] extends { recipientsEnv: string } ? Type : never;
}[NotificationType];

type EmailRecipient = { contactId: string } | { email: string; language: EmailLanguage };

type OtherEmail = EmailDescription & {
	key: string;
	status: 'planned' | 'external';
	source: string;
	// Live status and steps are read from SendGrid for automations with these names.
	sendgridAutomations?: string[];
};

// Emails that are not sent through sendNotification yet: planned ones, and
// ones that other systems send today.
export const otherEmails: OtherEmail[] = [
	{
		key: 'welcome-series',
		name: 'Welcome series',
		description:
			'Replaced by Newsletter welcome 1 to 4 and paused since 24 November 2026. To be deleted in SendGrid, then here.',
		trigger: 'SendGrid Automation when a contact enters the segment "Welcome Automation EN/DE/FR"; then every 4 days.',
		audience: 'contributor',
		category: 'marketing',
		languages: ['de', 'en', 'fr'],
		status: 'external',
		source: 'SendGrid Automation',
		sendgridAutomations: ['Welcome Series (EN)', 'Welcome Series (DE)', 'Welcome Series (FR)'],
	},
	{
		key: 'donor-welcome-series',
		name: 'Donor welcome series',
		description: 'Draft that was never sent, replaced by Donor welcome 1 to 4. To be deleted in SendGrid, then here.',
		trigger: 'SendGrid Automation, entry segment limited to one test address.',
		audience: 'contributor',
		category: 'marketing',
		languages: ['en'],
		status: 'external',
		source: 'SendGrid Automation (draft)',
		sendgridAutomations: ['Donor Welcome Series'],
	},
	{
		key: 'newsletter',
		name: 'Monthly newsletter',
		description: 'Monthly update to everyone on the newsletter list, built by hand.',
		trigger: 'A person sends it as a SendGrid Single Send at the start of the month.',
		audience: 'contributor',
		category: 'marketing',
		languages: ['en'],
		status: 'external',
		source: 'SendGrid Single Send',
	},
	{
		key: 'magic-login-link',
		name: 'Login link',
		description: 'Sign-in link for the dashboard, portal and partner space, with Firebase default copy.',
		trigger: 'Someone requests a login link on the login page.',
		audience: 'contributor',
		category: 'auth',
		languages: ['en'],
		status: 'external',
		source: 'Firebase Auth',
	},
	{
		key: 'stripe-receipts',
		name: 'Stripe receipts and payment emails',
		description: 'Payment receipts, failed payments and expiring cards, if enabled in the Stripe dashboard.',
		trigger: 'Card payments and subscription events in Stripe.',
		audience: 'contributor',
		category: 'transactional',
		languages: ['en'],
		status: 'external',
		source: 'Stripe',
	},
	{
		key: 'donation-thank-you',
		name: 'Thank you for your donation',
		description: 'Confirms a donation with amount, campaign and what happens next.',
		trigger: 'Successful card payment or imported bank transfer.',
		audience: 'contributor',
		category: 'transactional',
		languages: ['de', 'en', 'fr', 'it'],
		status: 'planned',
		source: 'Code',
	},
	{
		key: 'subscription-payment-failed',
		name: 'Monthly donation payment failed',
		description: 'Asks the contributor to update their payment method.',
		trigger: 'A subscription charge fails in Stripe.',
		audience: 'contributor',
		category: 'transactional',
		languages: ['de', 'en', 'fr', 'it'],
		status: 'planned',
		source: 'Code',
	},
	{
		key: 'first-payout',
		name: 'First payout confirmation',
		description: 'Tells a new contributor that their money reached recipients. Switched off since the legacy functions.',
		trigger: "First confirmed payout after a contributor's first donation.",
		audience: 'contributor',
		category: 'transactional',
		languages: ['de', 'en', 'fr', 'it'],
		status: 'planned',
		source: 'Code',
	},
	{
		key: 'donation-certificate-ready',
		name: 'Donation certificate ready',
		description: 'Link to the yearly donation certificate in the dashboard.',
		trigger: "Daily cron in January for last year's certificates (PR #3346).",
		audience: 'contributor',
		category: 'transactional',
		languages: ['de', 'en', 'fr', 'it'],
		status: 'planned',
		source: 'Code',
	},
	{
		key: 'campaign-milestones',
		name: 'Campaign approved, milestone, ending soon, ended',
		description: 'Keeps campaign creators informed about their campaign.',
		trigger: 'Approval in Storyblok, contributions crossing 50 % and the goal, a daily cron before and after the end date.',
		audience: 'contributor',
		category: 'transactional',
		languages: ['de', 'en', 'fr', 'it'],
		status: 'planned',
		source: 'Code',
	},
];

export type CampaignCreatedEmailData = {
	id: string;
	slug: string;
	title: string;
	storyId: number;
	creatorName: string;
	goal: number | null;
	currency: string;
	endDate: Date;
	public: boolean;
	hasAccount: boolean;
};

export type CampaignEditedEmailData = {
	id: string;
	slug: string;
	title: string;
	storyId: number;
	editorName: string;
	changedFields: string[];
	hadUnpublishedChanges: boolean;
};

type WelcomeEmailData = {
	firstName: string | null;
};

type NotificationDataByType = {
	'monthly-summary': MonthlySummary;
	'campaign-created': CampaignCreatedEmailData;
	'campaign-edited': CampaignEditedEmailData;
	'newsletter-welcome-1': WelcomeEmailData;
	'newsletter-welcome-2': WelcomeEmailData;
	'newsletter-welcome-3': WelcomeEmailData;
	'newsletter-welcome-4': WelcomeEmailData;
	'donor-welcome-1': WelcomeEmailData;
	'donor-welcome-2': WelcomeEmailData;
	'donor-welcome-3': WelcomeEmailData;
	'donor-welcome-4': WelcomeEmailData;
};

export type NotificationContent = {
	[Type in NotificationType]: { type: Type; data: NotificationDataByType[Type] };
}[NotificationType];

export type SendNotificationInput = {
	[Type in NotificationType]: { type: Type; data: NotificationDataByType[Type] } & (Type extends StaffNotificationType
		? object
		: { to: EmailRecipient });
}[NotificationType] & {
	// Scoped per receiver, so a retry only sends to those who did not get it yet.
	idempotencyKey?: string;
	campaignId?: string;
};

export type RenderedEmail = {
	subject: string;
	text: string;
	html?: string;
};

// A row that stays queued this long was left by a run that died during or after the SendGrid call,
// or SendGrid accepted the email but its message ID could not be stored.
export const STALE_QUEUED_MS = 15 * 60 * 1000;

// Marks a failed row that may have reached the person already, so it is never sent again.
export const DELIVERY_UNKNOWN_MESSAGE = 'The attempt stopped before its outcome was logged. Delivery unknown.';

// SendGrid events arrive out of order; a status only replaces one with a lower rank.
export const sentEmailStatusRank = {
	scheduled: 0,
	queued: 0,
	failed: 0,
	sent: 1,
	deferred: 2,
	delivered: 3,
	opened: 4,
	bounced: 5,
	dropped: 5,
	spam_reported: 5,
	skipped: 5,
} as const satisfies Record<SentEmailStatus, number>;

export type EmailCatalogEntry = EmailDescription & {
	key: string;
	status: 'live' | 'planned' | 'external';
	source: string;
	// Null for emails other systems send: their log is not here.
	sentCount: number | null;
	problemCount30Days: number | null;
	lastSentAt: Date | null;
};

export type EmailPreview = {
	from: string;
	to: string;
	subject: string;
	body: string;
	html: string | null;
	language: EmailLanguage;
};

export type EmailAutomationView = {
	name: string;
	status: string;
	steps: { number: number; delay: string; subject: string }[];
};

export type EmailCatalogDetail = EmailCatalogEntry & {
	// Null for emails other systems send.
	from: string | null;
	unsubscribeGroup: string | null;
	receivers: string[];
	preview: EmailPreview | null;
	previewError: string | null;
};

export const EMAIL_AUTOMATIONS_CACHE_TAG = 'email-automations';

export type SendNotificationResult = {
	sent: number;
	skipped: number;
};

export type SentEmailTableViewRow = {
	id: string;
	sentAt: Date;
	toEmail: string;
	subject: string;
	body: string;
	fromEmail: string;
	type: string;
	language: string;
	status: SentEmailStatus;
	errorMessage: string;
	contact: string;
};

export type SentEmailTableQuery = {
	page: number;
	pageSize: number;
	search: string;
	sortBy?: string;
	sortDirection?: 'asc' | 'desc';
	sentEmailType?: string;
	sentEmailStatus?: string;
	sentEmailLanguage?: string;
	sentEmailError?: string;
	sentWithinDays?: string;
};

export const sentWithinDaysOptions = [
	{ value: '1', label: 'Last 24 hours' },
	{ value: '7', label: 'Last 7 days' },
	{ value: '30', label: 'Last 30 days' },
	{ value: '90', label: 'Last 90 days' },
] as const;

export type SentEmailPaginatedTableView = {
	tableRows: SentEmailTableViewRow[];
	totalCount: number;
};
