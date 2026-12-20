import { STORYBLOK_SPACE_TIMEZONE } from '@/lib/storyblok/storyblok-utils';
import { DateTime } from 'luxon';
import { cacheLife } from 'next/cache';
import { nowMs } from './now';

/**
 * Prerendering rejects reading the clock outside a cache, so pages that count up to today read it here. The entry
 * ends at the next midnight and not a day after it was written, or a page would show yesterday for hours.
 */
export const getTodayMs = async () => {
	'use cache';
	const time = nowMs();
	// Dates in the CMS are whole days in the time zone of the space
	const nextDay = DateTime.fromMillis(time, { zone: STORYBLOK_SPACE_TIMEZONE }).plus({ days: 1 }).startOf('day');
	const secondsLeft = Math.max(Math.ceil((nextDay.toMillis() - time) / 1000), 60);
	// `expire` as well: past `revalidate` alone, the next read still gets the old day while a new one is made
	cacheLife({ revalidate: secondsLeft, expire: secondsLeft });

	return Promise.resolve(time);
};
