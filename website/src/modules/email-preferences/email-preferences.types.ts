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

// welcome and donations are null when their SendGrid group is not set up, or the series is not live yet.
export type EmailPreferences = {
	email: string;
	newsletter: { subscribed: boolean };
	welcome: { state: WelcomeSeriesState; received: number; total: number } | null;
	donations: { subscribed: boolean } | null;
};
