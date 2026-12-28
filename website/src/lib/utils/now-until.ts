import { STORYBLOK_SPACE_TIMEZONE } from '@/lib/storyblok/storyblok-utils';
import { DateTime } from 'luxon';
import { cacheLife } from 'next/cache';
import { nowMs } from './now';

// Next.js leaves a cache entry that expires in under five minutes out of the prerendered page
const SHORTEST_LIFE_SECONDS = 300;

/**
 * How long a reading of the clock stays good: until the next of the moments, at the latest until midnight in the
 * time zone of the space. Never under five minutes, so something that changes at 18:00 can show its old state until
 * 18:05.
 */
export const secondsUntilNext = (time: number, moments: number[]) => {
	const nextDay = DateTime.fromMillis(time, { zone: STORYBLOK_SPACE_TIMEZONE }).plus({ days: 1 }).startOf('day');
	const next = Math.min(nextDay.toMillis(), ...moments.filter((moment) => moment > time));

	return Math.max(Math.ceil((next - time) / 1000), SHORTEST_LIFE_SECONDS);
};

/**
 * The time, for content that changes at known moments, e.g. an event that turns from upcoming to past when it ends.
 * Like `getTodayMs`, but the entry already ends at the next of these moments, and the cached page that read it with
 * it. Pass the moments sorted, so the same list hits the same entry.
 */
export const getNowMsUntilNext = async (moments: number[]) => {
	'use cache';
	const time = nowMs();
	const secondsLeft = secondsUntilNext(time, moments);
	// `expire` as well: past `revalidate` alone, the next read still gets the old time while a new one is made
	cacheLife({ revalidate: secondsLeft, expire: secondsLeft });

	return Promise.resolve(time);
};
