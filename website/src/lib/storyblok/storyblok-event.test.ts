import {
	buildEventCalendarFile,
	formatEventClock,
	formatEventDates,
	formatEventPrice,
	getEventTimeParts,
	getEventTiming,
	isEventPast,
	parseEventPrice,
	sortEventsByStart,
} from './storyblok-event';

// Storyblok stores date fields in UTC; the space is in Zurich (UTC+2 in summer, UTC+1 in winter)
const timingOf = (start: string, end?: string, allDay?: boolean) => {
	const timing = getEventTiming({ start, end, allDay });
	if (!timing) {
		throw new Error(`No timing for ${start}`);
	}

	return timing;
};
const ms = (iso: string) => Date.parse(iso);

describe('getEventTiming', () => {
	it('has no timing without a readable start', () => {
		expect(getEventTiming({ start: '' })).toBeUndefined();
		expect(getEventTiming({ start: 'soon' })).toBeUndefined();
	});

	it('ends an event with times at its end', () => {
		// 12 June 2027, 16:00 to 22:00 in Zurich
		const timing = timingOf('2027-06-12 14:00', '2027-06-12 20:00');

		expect(isEventPast(timing, ms('2027-06-12T19:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2027-06-12T20:00:00Z'))).toBe(true);
	});

	it('keeps a party that ends at midnight on the day it started', () => {
		const timing = timingOf('2027-06-12 14:00', '2027-06-12 22:00');

		expect(timing.lastDay.toISODate()).toBe('2027-06-12');
		expect(isEventPast(timing, ms('2027-06-12T21:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2027-06-12T22:00:00Z'))).toBe(true);
	});

	it('ends an event without an end time at the end of its day in Zurich', () => {
		const timing = timingOf('2027-06-12 14:00');

		expect(isEventPast(timing, ms('2027-06-12T21:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2027-06-12T22:00:00Z'))).toBe(true);
	});

	it('ends a whole-day event at the end of its last day in Zurich', () => {
		// 9 to 10 May 2026: midnight in Zurich is 22:00 UTC the day before
		const timing = timingOf('2026-05-08 22:00', '2026-05-09 22:00', true);

		expect(timing.isTimed).toBe(false);
		expect(timing.lastDay.toISODate()).toBe('2026-05-10');
		expect(isEventPast(timing, ms('2026-05-10T21:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2026-05-10T22:00:00Z'))).toBe(true);
	});

	it('reads dates without a time as whole days when "all day" is not ticked', () => {
		const single = timingOf('2025-12-16 23:00');
		const range = timingOf('2026-05-08 22:00', '2026-05-09 22:00');

		expect(single.isTimed).toBe(false);
		expect(isEventPast(single, ms('2025-12-17T22:59:00Z'))).toBe(false);
		expect(isEventPast(single, ms('2025-12-17T23:00:00Z'))).toBe(true);
		expect(range.lastDay.toISODate()).toBe('2026-05-10');
	});

	it('keeps a night that runs into the small hours on the day it started', () => {
		// 5 December 2026, 18:00 to 02:00 in Zurich
		const timing = timingOf('2026-12-05 17:00', '2026-12-06 01:00');

		expect(timing.lastDay.toISODate()).toBe('2026-12-05');
		expect(isEventPast(timing, ms('2026-12-06T00:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2026-12-06T01:00:00Z'))).toBe(true);
	});

	it('draws the line at 6 am on the clock when the clocks change that night', () => {
		// 30 October 2027, 18:00 to 05:30 in Zurich: the clocks go back at 3 am
		expect(timingOf('2027-10-30 16:00', '2027-10-31 04:30').lastDay.toISODate()).toBe('2027-10-30');
		// 27 March 2027, 18:00 to 06:30 in Zurich: the clocks go forward at 2 am
		expect(timingOf('2027-03-27 17:00', '2027-03-28 04:30').lastDay.toISODate()).toBe('2027-03-28');
	});

	it('shows two days when the event runs into the next morning or lasts a day', () => {
		expect(timingOf('2026-12-05 17:00', '2026-12-06 08:00').lastDay.toISODate()).toBe('2026-12-06');
		// 03:00 to 04:00 the next day
		expect(timingOf('2026-12-05 02:00', '2026-12-06 03:00').lastDay.toISODate()).toBe('2026-12-06');
	});

	it('counts an end date without a time as the whole last day of an event that starts at a time', () => {
		// 5 September 2026 at 16:00 to 10 September, picked without a time
		const timing = timingOf('2026-09-05 14:00', '2026-09-09 22:00');

		expect(timing.isTimed).toBe(true);
		expect(timing.lastDay.toISODate()).toBe('2026-09-10');
		expect(isEventPast(timing, ms('2026-09-10T21:59:00Z'))).toBe(false);
		expect(isEventPast(timing, ms('2026-09-10T22:00:00Z'))).toBe(true);
	});

	it('reads dates picked without a time on UTC as whole days', () => {
		const single = timingOf('2026-05-09 00:00');
		const range = timingOf('2026-05-09 00:00', '2026-05-10 00:00');

		expect(single.isTimed).toBe(false);
		expect(single.start.toISODate()).toBe('2026-05-09');
		expect(range.isTimed).toBe(false);
		expect(range.lastDay.toISODate()).toBe('2026-05-10');
		expect(isEventPast(range, ms('2026-05-10T21:59:00Z'))).toBe(false);
		expect(isEventPast(range, ms('2026-05-10T22:00:00Z'))).toBe(true);
	});

	it('ignores an end before the start', () => {
		expect(timingOf('2027-06-12 14:00', '2027-06-11 14:00').end).toBeUndefined();
	});
});

describe('formatEventDates', () => {
	const single = timingOf('2027-06-11 22:00', undefined, true);
	const sameMonth = timingOf('2026-05-08 22:00', '2026-05-09 22:00', true);
	const acrossMonths = timingOf('2026-01-29 23:00', '2026-02-01 23:00', true);
	const acrossYears = timingOf('2026-12-29 23:00', '2027-01-01 23:00', true);

	it.each([
		['en', '12 June 2027', '9–10 May 2026', '30 January – 2 February 2026', '30 December 2026 – 2 January 2027'],
		['de', '12. Juni 2027', '9.–10. Mai 2026', '30. Januar – 2. Februar 2026', '30. Dezember 2026 – 2. Januar 2027'],
		['fr', '12 juin 2027', '9–10 mai 2026', '30 janvier – 2 février 2026', '30 décembre 2026 – 2 janvier 2027'],
		['it', '12 giugno 2027', '9–10 maggio 2026', '30 gennaio – 2 febbraio 2026', '30 dicembre 2026 – 2 gennaio 2027'],
	])('writes dates and ranges in %s', (language, one, month, months, years) => {
		expect(formatEventDates(single, language).date).toBe(one);
		expect(formatEventDates(sameMonth, language).date).toBe(month);
		expect(formatEventDates(acrossMonths, language).date).toBe(months);
		expect(formatEventDates(acrossYears, language).date).toBe(years);
	});

	it('fills the date tile', () => {
		expect(formatEventDates(single, 'en')).toMatchObject({ day: '12', month: 'Jun 2027', monthLong: 'June 2027' });
		expect(formatEventDates(sameMonth, 'en')).toMatchObject({ day: '9–10', month: 'May 2026', monthLong: 'May 2026' });
		expect(formatEventDates(acrossMonths, 'en')).toMatchObject({
			day: '30–2',
			month: 'Jan–Feb 2026',
			monthLong: 'January–February 2026',
		});
		expect(formatEventDates(acrossYears, 'en')).toMatchObject({
			month: 'Dec 2026 – Jan 2027',
			monthLong: 'December 2026 – January 2027',
		});
	});

	it('shows a night that ends at midnight as one day', () => {
		expect(formatEventDates(timingOf('2027-06-12 14:00', '2027-06-12 22:00'), 'en').date).toBe('12 June 2027');
	});

	it('reads English for a language without formats of its own', () => {
		expect(formatEventDates(single, 'kri')).toMatchObject({ date: '12 June 2027', month: 'Jun 2027' });
	});
});

describe('event times', () => {
	const afternoon = timingOf('2027-06-12 14:30', '2027-06-12 20:00');

	it.each([
		['en', '4:30 pm', '10 pm'],
		['de', '16.30 Uhr', '22 Uhr'],
		['fr', '16 h 30', '22 h'],
		['it', '16:30', '22'],
	])('writes clock times in %s', (language, start, end) => {
		expect(formatEventClock(afternoon.start, language)).toBe(start);
		expect(afternoon.end && formatEventClock(afternoon.end, language)).toBe(end);
	});

	it('names the weekday and the times of a one-day event', () => {
		expect(getEventTimeParts(afternoon, 'en')).toEqual({
			weekday: 'Saturday',
			start: '4:30 pm',
			end: '10 pm',
			endsAtMidnight: false,
		});
		expect(getEventTimeParts(afternoon, 'fr')?.weekday).toBe('Samedi');
	});

	it('marks an end at midnight instead of naming an hour', () => {
		expect(getEventTimeParts(timingOf('2027-06-12 14:00', '2027-06-12 22:00'), 'en')).toEqual({
			weekday: 'Saturday',
			start: '4 pm',
			end: undefined,
			endsAtMidnight: true,
		});
	});

	it('names both times of a night that ends in the small hours', () => {
		expect(getEventTimeParts(timingOf('2026-12-05 17:00', '2026-12-06 01:00'), 'en')).toEqual({
			weekday: 'Saturday',
			start: '6 pm',
			end: '2 am',
			endsAtMidnight: false,
		});
	});

	it('has no times for whole days and for several days', () => {
		expect(getEventTimeParts(timingOf('2026-05-08 22:00', '2026-05-09 22:00', true), 'en')).toBeUndefined();
		expect(getEventTimeParts(timingOf('2027-06-12 14:00', '2027-06-14 20:00'), 'en')).toBeUndefined();
	});
});

describe('event prices', () => {
	it('reads an empty field as no price and 0 as free', () => {
		expect(parseEventPrice('')).toBeUndefined();
		expect(parseEventPrice(undefined)).toBeUndefined();
		expect(parseEventPrice('abc')).toBeUndefined();
		expect(parseEventPrice('0')).toBe(0);
		expect(parseEventPrice('15')).toBe(15);
		expect(parseEventPrice(12.5)).toBe(12.5);
	});

	it('writes the price as each language does', () => {
		// A space that does not break keeps the amount and the currency on one line
		const plain = (price: string) => price.replace(/\s/g, ' ');

		expect(plain(formatEventPrice(15, 'CHF', 'en'))).toBe('CHF 15');
		expect(plain(formatEventPrice(12.5, 'EUR', 'en'))).toBe('EUR 12.50');
		expect(plain(formatEventPrice(15, 'CHF', 'de'))).toBe('15 CHF');
	});
});

describe('sortEventsByStart', () => {
	const events = [
		{ id: 'may', timing: timingOf('2026-05-08 22:00') },
		{ id: 'september', timing: timingOf('2026-09-04 22:00') },
		{ id: 'january', timing: timingOf('2026-01-29 23:00') },
	];

	it('puts the nearest upcoming event first', () => {
		expect(sortEventsByStart(events, 'nearest').map(({ id }) => id)).toEqual(['january', 'may', 'september']);
	});

	it('puts the newest past event first', () => {
		expect(sortEventsByStart(events, 'newest').map(({ id }) => id)).toEqual(['september', 'may', 'january']);
	});
});

describe('buildEventCalendarFile', () => {
	const base = { uid: 'event-1', title: 'Lake Night', changedAt: '2027-01-05T09:30:00.000Z' };

	it('writes an event with times in UTC', () => {
		const file = buildEventCalendarFile({
			...base,
			location: 'Mythenquai, Zurich',
			description: 'Swim; then dinner.\nBring a friend',
			timing: timingOf('2027-06-12 14:00', '2027-06-12 22:00'),
		});

		expect(file.split('\r\n')).toEqual([
			'BEGIN:VCALENDAR',
			'VERSION:2.0',
			'PRODID:-//Social Income//Events//EN',
			'CALSCALE:GREGORIAN',
			'METHOD:PUBLISH',
			'BEGIN:VEVENT',
			'UID:event-1@socialincome.org',
			'DTSTAMP:20270105T093000Z',
			'DTSTART:20270612T140000Z',
			'DTEND:20270612T220000Z',
			'SUMMARY:Lake Night',
			'DESCRIPTION:Swim\\; then dinner.\\nBring a friend',
			'LOCATION:Mythenquai\\, Zurich',
			'END:VEVENT',
			'END:VCALENDAR',
			'',
		]);
	});

	it('writes whole days with the day after the last one as the end', () => {
		const file = buildEventCalendarFile({ ...base, timing: timingOf('2026-05-08 22:00', '2026-05-09 22:00', true) });

		expect(file).toContain('DTSTART;VALUE=DATE:20260509\r\nDTEND;VALUE=DATE:20260511\r\n');
	});

	it('folds lines longer than 75 bytes', () => {
		const file = buildEventCalendarFile({
			...base,
			description: 'é'.repeat(100),
			timing: timingOf('2027-06-12 14:00'),
		});

		expect(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
		expect(file.replace(/\r\n /g, '')).toContain(`DESCRIPTION:${'é'.repeat(100)}`);
	});
});
