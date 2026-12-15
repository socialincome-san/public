import type { RecipientReviewReason } from '@/modules/recipients/recipient.types';

export const formatReviewDate = (date: Date, withTime = false): string =>
	new Intl.DateTimeFormat('de-CH', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
	}).format(date);

export const summarizeReviewReason = (reason: RecipientReviewReason): string =>
	reason.type === 'too-many-payouts'
		? `More payouts than expected (${reason.payoutCount}/${reason.expectedPayoutCount})`
		: 'Flagged manually';

const relativeTimeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "3 days ago" within the last 30 days, the date before. */
export const formatRecentReviewDate = (date: Date, now: Date): string => {
	const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
	if (minutes > -1) {
		return 'just now';
	}
	if (minutes > -60) {
		return relativeTimeFormat.format(minutes, 'minute');
	}
	const hours = Math.round(minutes / 60);
	if (hours > -24) {
		return relativeTimeFormat.format(hours, 'hour');
	}
	const days = Math.round(hours / 24);

	return days > -30 ? relativeTimeFormat.format(days, 'day') : formatReviewDate(date);
};
