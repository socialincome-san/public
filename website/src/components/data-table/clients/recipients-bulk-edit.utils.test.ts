import { Gender } from '@/generated/prisma/enums';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import {
	formatGenderLabel,
	getStartDateTargets,
	summarizeCurrentGenders,
	summarizeCurrentStartDates,
	toUtcCalendarDate,
} from './recipients-bulk-edit.utils';

const makeRow = (overrides: Partial<RecipientTableViewRow>): RecipientTableViewRow => ({
	id: 'rec-1',
	firebaseAuthUserId: '',
	country: 'SL',
	firstName: 'Aminata',
	lastName: 'K.',
	paymentCode: null,
	dateOfBirth: null,
	gender: null,
	startDate: null,
	localPartnerName: 'Rainbo Initiative',
	suspendedAt: null,
	suspensionReason: null,
	interruptedAt: null,
	programId: 'prog-1',
	programName: 'Sierra Leone Livelihoods',
	payoutsReceived: 0,
	payoutsTotal: 18,
	payoutsProgressPercent: 0,
	createdAt: new Date('2026-10-23T00:00:00.000Z'),
	status: 'future',
	...overrides,
});

describe('recipients bulk edit utils', () => {
	test('formats gender labels including Not set', () => {
		expect(formatGenderLabel(Gender.female)).toBe('Female');
		expect(formatGenderLabel(Gender.male)).toBe('Male');
		expect(formatGenderLabel(Gender.other)).toBe('Other');
		expect(formatGenderLabel(Gender.private)).toBe('Prefer not to say');
		expect(formatGenderLabel(null)).toBe('Not set');
	});

	test('summarizes current start dates and genders across selection', () => {
		const rows = [
			makeRow({ id: '1', startDate: new Date('2026-11-15T12:00:00.000Z'), gender: null }),
			makeRow({ id: '2', startDate: new Date('2026-11-15T12:00:00.000Z'), gender: Gender.female }),
			makeRow({ id: '3', startDate: new Date('2026-12-15T12:00:00.000Z'), gender: null }),
		];

		expect(summarizeCurrentStartDates(rows)).toBe('15.11.2026 (2) · 15.12.2026 (1)');
		expect(summarizeCurrentGenders(rows)).toBe('Not set (2) · Female (1)');
	});

	test('keeps the picked calendar day in UTC', () => {
		expect(toUtcCalendarDate(new Date(2027, 0, 1, 0, 30))).toEqual(new Date('2027-01-01T12:00:00.000Z'));
		expect(toUtcCalendarDate(new Date(2027, 0, 1, 23, 30))).toEqual(new Date('2027-01-01T12:00:00.000Z'));
	});

	test('only future recipients can get a new start date', () => {
		const rows = [
			makeRow({ id: '1', status: 'future', startDate: new Date('2026-11-15T12:00:00.000Z') }),
			makeRow({ id: '2', status: 'active', startDate: new Date('2026-10-15T12:00:00.000Z') }),
			makeRow({ id: '3', status: 'future', startDate: null }),
			makeRow({ id: '4', status: 'suspended' }),
			makeRow({ id: '5', status: 'interrupted' }),
			makeRow({ id: '6', status: 'completed' }),
		];

		expect(getStartDateTargets(rows).map((row) => row.id)).toEqual(['1', '3']);
	});
});
