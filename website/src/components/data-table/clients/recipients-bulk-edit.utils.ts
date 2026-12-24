import { Gender } from '@/generated/prisma/enums';
import { formatUtcDate } from '@/lib/utils/string-utils';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';

const GENDER_LABELS: Record<Gender, string> = {
	female: 'Female',
	male: 'Male',
	other: 'Other',
	private: 'Prefer not to say',
};

export const GENDER_OPTIONS = [Gender.female, Gender.male, Gender.other, Gender.private].map((value) => ({
	value,
	label: GENDER_LABELS[value],
}));

export const formatGenderLabel = (gender: Gender | null): string => (gender ? GENDER_LABELS[gender] : 'Not set');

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

/** The server applies the same rule: only future recipients can get a new start date. */
export const getStartDateTargets = (rows: readonly RecipientTableViewRow[]) => rows.filter((row) => row.status === 'future');

/** The date picker returns local noon, which is another UTC day in time zones from UTC+13 on. */
export const toUtcCalendarDate = (date: Date): Date =>
	new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
