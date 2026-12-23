export const EMAIL_PREFERENCE_CHANGES = [
	'subscribe-newsletter',
	'unsubscribe-newsletter',
	'start-welcome',
	'stop-welcome',
	'resume-welcome',
	'subscribe-donations',
	'unsubscribe-donations',
	'unsubscribe-all',
] as const;

export type EmailPreferenceChange = (typeof EMAIL_PREFERENCE_CHANGES)[number];

export type WelcomeSeriesState = 'not-started' | 'running' | 'stopped' | 'completed';

// newsletter is null when its status could not be read. welcome and donations are null when their SendGrid
// group is not set up. welcome is null too when the person can neither start, stop nor resume the series.
export type EmailPreferences = {
	email: string;
	canUnsubscribeFromAll: boolean;
	newsletter: { subscribed: boolean } | null;
	welcome: { state: WelcomeSeriesState; received: number; total: number } | null;
	donations: { subscribed: boolean } | null;
};
