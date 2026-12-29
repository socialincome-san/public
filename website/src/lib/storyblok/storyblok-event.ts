import { defaultLanguage } from '@/lib/i18n/utils';
import { DateTime } from 'luxon';
import { STORYBLOK_SPACE_TIMEZONE, toDateObject } from './storyblok-utils';

type EventDateFields = {
	start?: string | null;
	end?: string | null;
	allDay?: boolean;
};

export type EventTiming = {
	start: DateTime;
	/** The start of the last day the event shows. A night that ends by 6 am belongs to the day it started on. */
	lastDay: DateTime;
	/** The clock time an event with times ends at. */
	end?: DateTime;
	isTimed: boolean;
	/** From this moment on the event is past. */
	pastFromMs: number;
};

const toValidDate = (date: string | null | undefined) => {
	const dateObject = date ? toDateObject(date, defaultLanguage) : undefined;

	return dateObject?.isValid ? dateObject : undefined;
};

const isMidnight = (time: DateTime) => time.hour === 0 && time.minute === 0;

// A date picked without a time is stored as midnight where the editor sits: in the space, or on UTC (West Africa)
const isDateOnly = (time: DateTime) => isMidnight(time) || isMidnight(time.toUTC());

/**
 * When an event takes place, in the time zone of the space. An event is over after its end, or at the end of its
 * last day if it has no end time. Dates without a time count as whole days, also when "all day" is not ticked.
 * Nothing without a readable start.
 */
export const getEventTiming = ({ start: startField, end: endField, allDay }: EventDateFields): EventTiming | undefined => {
	const start = toValidDate(startField);
	if (!start) {
		return undefined;
	}
	const fieldEnd = toValidDate(endField);
	const end = fieldEnd && fieldEnd > start ? fieldEnd : undefined;
	if (allDay || (isDateOnly(start) && (!end || isDateOnly(end)))) {
		const lastDay = (end ?? start).startOf('day');

		return { start: start.startOf('day'), lastDay, isTimed: false, pastFromMs: lastDay.plus({ days: 1 }).toMillis() };
	}
	const firstDay = start.startOf('day');
	if (!end) {
		return { start, lastDay: firstDay, isTimed: true, pastFromMs: firstDay.plus({ days: 1 }).toMillis() };
	}
	// A night that runs into the small hours belongs to the day it started on. 6 am on the clock: added as hours it
	// would be 5 or 7 am on the days the clocks change
	if (end <= firstDay.plus({ days: 1 }).set({ hour: 6 }) && end < start.plus({ days: 1 })) {
		return { start, lastDay: firstDay, end, isTimed: true, pastFromMs: end.toMillis() };
	}
	// Days later, an end without a time names the last day, which counts in full
	const lastMoment = isDateOnly(end) ? end.startOf('day').plus({ days: 1 }) : end;
	const lastDay = lastMoment.minus({ milliseconds: 1 }).startOf('day');

	return { start, lastDay, end: lastMoment, isTimed: true, pastFromMs: lastMoment.toMillis() };
};

export const isEventPast = (timing: EventTiming, nowMs: number) => nowMs >= timing.pastFromMs;

const hasOwnFormats = (language: string) => language === 'de' || language === 'fr' || language === 'it';

// British English writes the day first, as the other languages do. Languages without texts of their own read English.
const toLocale = (language: string) => (hasOwnFormats(language) ? language : 'en-GB');

const formatter = (locale: string, options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat(locale, { ...options, timeZone: STORYBLOK_SPACE_TIMEZONE });

export type EventDateLabels = {
	/** "12", or "5–10" for several days */
	day: string;
	/** "Dec 2026" */
	month: string;
	/** "December 2026" */
	monthLong: string;
	/** "5–10 September 2026" */
	date: string;
};

/**
 * The date of an event in the pieces the cards show. Several days read as a range, also across months and years:
 * "9–10 May 2026", "30 January – 2 February 2026", "30 December 2026 – 2 January 2027".
 */
export const formatEventDates = ({ start, lastDay }: EventTiming, language: string): EventDateLabels => {
	const first = start.toJSDate();
	const last = lastDay.toJSDate();
	const full = formatter(toLocale(language), { day: 'numeric', month: 'long', year: 'numeric' });
	const dayMonth = formatter(toLocale(language), { day: 'numeric', month: 'long' });
	// Not British here: it shortens September to "Sept"
	const monthLocale = hasOwnFormats(language) ? language : 'en';
	const monthYear = (month: 'short' | 'long') => formatter(monthLocale, { month, year: 'numeric' });
	const monthOnly = (month: 'short' | 'long') => formatter(monthLocale, { month });
	if (start.hasSame(lastDay, 'day')) {
		return {
			day: String(start.day),
			month: monthYear('short').format(first),
			monthLong: monthYear('long').format(first),
			date: full.format(first),
		};
	}
	const day = `${start.day}–${lastDay.day}`;
	if (start.hasSame(lastDay, 'month')) {
		// German counts days with a dot: "9.–10. Mai 2026"
		const firstDay = language === 'de' ? `${start.day}.` : String(start.day);

		return {
			day,
			month: monthYear('short').format(first),
			monthLong: monthYear('long').format(first),
			date: `${firstDay}–${full.format(last)}`,
		};
	}
	if (start.hasSame(lastDay, 'year')) {
		return {
			day,
			month: `${monthOnly('short').format(first)}–${monthYear('short').format(last)}`,
			monthLong: `${monthOnly('long').format(first)}–${monthYear('long').format(last)}`,
			date: `${dayMonth.format(first)} – ${full.format(last)}`,
		};
	}

	return {
		day,
		month: `${monthYear('short').format(first)} – ${monthYear('short').format(last)}`,
		monthLong: `${monthYear('long').format(first)} – ${monthYear('long').format(last)}`,
		date: `${full.format(first)} – ${full.format(last)}`,
	};
};

/** A clock time as each language writes it in running text: "4 pm", "16 Uhr", "16 h 30", "16:30". */
export const formatEventClock = (time: DateTime, language: string) => {
	const minutes = String(time.minute).padStart(2, '0');
	const onTheHour = time.minute === 0;
	switch (language) {
		case 'de':
			return onTheHour ? `${time.hour} Uhr` : `${time.hour}.${minutes} Uhr`;
		case 'fr':
			return onTheHour ? `${time.hour} h` : `${time.hour} h ${minutes}`;
		case 'it':
			return onTheHour ? String(time.hour) : `${time.hour}:${minutes}`;
		default: {
			const hour = time.hour % 12 || 12;
			const period = time.hour < 12 ? 'am' : 'pm';

			return onTheHour ? `${hour} ${period}` : `${hour}:${minutes} ${period}`;
		}
	}
};

export type EventTimeParts = {
	/** "Saturday", with a capital, as it starts the line */
	weekday: string;
	start: string;
	/** Missing for an event without an end time */
	end?: string;
	endsAtMidnight: boolean;
};

/** The times of an event that starts and ends on one day. Nothing for whole days and for events over several days. */
export const getEventTimeParts = (timing: EventTiming, language: string): EventTimeParts | undefined => {
	if (!timing.isTimed || !timing.start.hasSame(timing.lastDay, 'day')) {
		return undefined;
	}
	const weekday = formatter(toLocale(language), { weekday: 'long' }).format(timing.start.toJSDate());
	const endsAtMidnight = timing.end !== undefined && isMidnight(timing.end);

	return {
		weekday: weekday.charAt(0).toLocaleUpperCase(toLocale(language)) + weekday.slice(1),
		start: formatEventClock(timing.start, language),
		end: timing.end && !endsAtMidnight ? formatEventClock(timing.end, language) : undefined,
		endsAtMidnight,
	};
};

/** "CHF 15", in the order each language writes it. Whole amounts show no decimals. */
export const formatEventPrice = (price: number, currency: string, language: string) =>
	new Intl.NumberFormat(toLocale(language), {
		style: 'currency',
		currency,
		currencyDisplay: 'code',
		minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
		maximumFractionDigits: 2,
	}).format(price);

/** The price field as a number. Empty means the event states no price; 0 means it is free. */
export const parseEventPrice = (price: string | number | null | undefined) => {
	if (price === null || price === undefined || String(price).trim() === '') {
		return undefined;
	}
	const amount = Number(price);

	return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
};

/** Upcoming events with the nearest first, past ones with the newest first. */
export const sortEventsByStart = <T extends { timing: EventTiming }>(events: T[], order: 'nearest' | 'newest') =>
	events.toSorted((a, b) => (a.timing.start.toMillis() - b.timing.start.toMillis()) * (order === 'nearest' ? 1 : -1));

// Commas, semicolons and line breaks separate values in a calendar file
const escapeCalendarText = (text: string) =>
	text
		.replace(/\\/g, '\\\\')
		.replace(/([,;])/g, '\\$1')
		.replace(/\r?\n/g, '\\n');

// Calendar apps expect lines of at most 75 bytes; a longer one continues on the next line after a space
const foldCalendarLine = (line: string) => {
	const parts: string[] = [];
	let part = '';
	for (const character of line) {
		if (Buffer.byteLength(part + character) > (parts.length === 0 ? 75 : 74)) {
			parts.push(part);
			part = '';
		}
		part += character;
	}

	return [...parts, part].join('\r\n ');
};

type CalendarEvent = {
	uid: string;
	title: string;
	description?: string;
	location?: string;
	/** When the entry last changed, so a calendar that already has it takes the newer one. */
	changedAt: string;
	timing: EventTiming;
};

/** The event as an iCalendar file (RFC 5545), as "Add to calendar" downloads it. */
export const buildEventCalendarFile = ({ uid, title, description, location, changedAt, timing }: CalendarEvent) => {
	const utc = (time: DateTime) => time.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
	const day = (time: DateTime) => time.toFormat('yyyyMMdd');
	const changed = toValidDate(changedAt) ?? timing.start;
	const dates = timing.isTimed
		? [`DTSTART:${utc(timing.start)}`, ...(timing.end ? [`DTEND:${utc(timing.end)}`] : [])]
		: // The end of a whole-day entry is the day after its last day
			[`DTSTART;VALUE=DATE:${day(timing.start)}`, `DTEND;VALUE=DATE:${day(timing.lastDay.plus({ days: 1 }))}`];

	return [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//Social Income//Events//EN',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'BEGIN:VEVENT',
		`UID:${uid}@socialincome.org`,
		`DTSTAMP:${utc(changed)}`,
		...dates,
		`SUMMARY:${escapeCalendarText(title)}`,
		...(description ? [`DESCRIPTION:${escapeCalendarText(description)}`] : []),
		...(location ? [`LOCATION:${escapeCalendarText(location)}`] : []),
		'END:VEVENT',
		'END:VCALENDAR',
	]
		.map(foldCalendarLine)
		.join('\r\n')
		.concat('\r\n');
};
