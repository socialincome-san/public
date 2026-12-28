import {
	type EventStory,
	getEventCardLabels,
	isPersonAtEvent,
	toEventCardEvent,
	withEventTiming,
} from '@/components/content-blocks/event.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { sortEventsByStart } from '@/lib/storyblok/storyblok-event';
import { getNowMsUntilNext } from '@/lib/utils/now-until';
import { getEventsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { getTranslations } from 'next-intl/server';

/**
 * The events as cards, each with its timing for sorting. The page that shows them is rebuilt when the next of them
 * ends, so an event moves from upcoming to past without anyone publishing.
 */
export const loadEventCards = async (stories: EventStory[], lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const events = withEventTiming(stories);
	const [t, nowMs] = await Promise.all([
		getTranslations('website-common'),
		getNowMsUntilNext(events.map(({ timing }) => timing.pastFromMs).toSorted((a, b) => a - b)),
	]);

	return {
		t,
		labels: getEventCardLabels(t),
		cards: events.map((event) => ({
			timing: event.timing,
			event: toEventCardEvent(event, { t, lang, currency, nowMs }),
		})),
	};
};

/** The past events a person is listed on, newest first. Nothing when there are none. */
export const loadPersonPastEvents = async (personUuid: string, lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const result = await getEventsAction(lang);
	const stories = result.success ? result.data.filter((story) => isPersonAtEvent(story, personUuid)) : [];
	if (stories.length === 0) {
		return undefined;
	}
	const { cards, labels } = await loadEventCards(stories, lang, currency);
	const events = sortEventsByStart(
		cards.filter(({ event }) => !event.upcoming),
		'newest',
	).map(({ event }) => event);

	return events.length > 0 ? { events, labels } : undefined;
};
