import { STORYBLOK_SPACE_TIMEZONE } from '@/lib/storyblok/storyblok-utils';
import { DateTime } from 'luxon';
import { cacheLife } from 'next/cache';
import { nowMs } from './now';

// Next.js leaves a cache entry that expires in under five minutes out of the prerendered page
const SHORTEST_LIFE_SECONDS = 300;

/**
 * How long a reading of the clock stays good: half the time until the next of the moments, or until midnight in the
 * time zone of the space if that comes first. Half, because a page built late in the life of the entry keeps it for
 * that whole length again, counted from its own build. Never under five minutes, so something that changes at 18:00
 * can show its old state until 18:10.
 */
export const clockLifeSeconds = (time: number, moments: number[]) => {
	const nextDay = DateTime.fromMillis(time, { zone: STORYBLOK_SPACE_TIMEZONE }).plus({ days: 1 }).startOf('day');
	const next = Math.min(nextDay.toMillis(), ...moments.filter((moment) => moment > time));

	return Math.max(Math.ceil((next - time) / 2000), SHORTEST_LIFE_SECONDS);
};

/**
 * The time, for content that changes at known moments, e.g. an event that turns from upcoming to past when it ends.
 * Like `getTodayMs`, but the entry ends well before the next of these moments, so the cached page that read it is
 * built again by then. Pass the moments sorted, so the same list hits the same entry.
 */
export const getNowMsUntilNext = async (moments: number[]) => {
	'use cache';
	const time = nowMs();
	const life = clockLifeSeconds(time, moments);
	// `expire` as well: past `revalidate` alone, the next read still gets the old time while a new one is made
	cacheLife({ revalidate: life, expire: life });

	return Promise.resolve(time);
};
