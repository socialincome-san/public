import { DateTime } from 'luxon';
import { cacheLife } from 'next/cache';
import { nowMs } from './now';

// Dates in the CMS are whole days in Zurich
const DAY_CHANGE_TIMEZONE = 'Europe/Zurich';

/**
 * Prerendering rejects reading the clock outside a cache, so pages that count up to today read it here. The entry
 * ends at the next midnight and not a day after it was written, or a page would show yesterday for hours.
 */
export const getTodayMs = async () => {
	'use cache';
	const time = nowMs();
	const nextDay = DateTime.fromMillis(time, { zone: DAY_CHANGE_TIMEZONE }).plus({ days: 1 }).startOf('day');
	cacheLife({ revalidate: Math.max(Math.ceil((nextDay.toMillis() - time) / 1000), 60) });

	return Promise.resolve(time);
};
