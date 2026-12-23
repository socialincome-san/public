import { Gender } from '@/generated/prisma/enums';
import { formatUtcDate } from '@/lib/utils/string-utils';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
	{ value: Gender.female, label: 'Female' },
	{ value: Gender.male, label: 'Male' },
	{ value: Gender.other, label: 'Other' },
	{ value: Gender.private, label: 'Prefer not to say' },
];

export const formatGenderLabel = (gender: Gender | null | undefined): string => {
	switch (gender) {
		case Gender.female:
			return 'Female';
		case Gender.male:
			return 'Male';
		case Gender.other:
			return 'Other';
		case Gender.private:
			return 'Prefer not to say';
		default:
			return 'Not set';
	}
};

const summarizeFormattedValues = (labels: string[]): string => {
	const counts = new Map<string, number>();
	for (const label of labels) {
		counts.set(label, (counts.get(label) ?? 0) + 1);
	}

	return [...counts.entries()].map(([label, count]) => `${label} (${count})`).join(' · ');
};

export const summarizeCurrentStartDates = (rows: readonly RecipientTableViewRow[]): string =>
	summarizeFormattedValues(rows.map((row) => (row.startDate ? formatUtcDate(row.startDate) : 'Not set')));

export const summarizeCurrentGenders = (rows: readonly RecipientTableViewRow[]): string =>
	summarizeFormattedValues(rows.map((row) => formatGenderLabel(row.gender)));

export const partitionStartDateTargets = (rows: readonly RecipientTableViewRow[]) => {
	const editable: RecipientTableViewRow[] = [];
	let skippedActiveCount = 0;

	for (const row of rows) {
		if (row.status === 'active' && row.startDate !== null) {
			skippedActiveCount += 1;
		} else {
			editable.push(row);
		}
	}

	return { editable, skippedActiveCount };
};

/** The date picker returns local noon, which is another UTC day in time zones from UTC+13 on. */
export const toUtcCalendarDate = (date: Date): Date =>
	new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
