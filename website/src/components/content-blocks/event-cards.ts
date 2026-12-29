import {
	type EventStory,
	getEventCardLabels,
	isEventOrganizer,
	isPersonAtEvent,
	toEventCardEvent,
	withEventTiming,
} from '@/components/content-blocks/event.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { formatEventDates, sortEventsByStart } from '@/lib/storyblok/storyblok-event';
import { getNowMsUntilNext } from '@/lib/utils/now-until';
import { getEventsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { eventHref } from '@socialincome/design-system/data-display/event-card/event-address';
import { getTranslations } from 'next-intl/server';

/**
 * The events as cards, each with its timing for sorting. The page that shows them is rebuilt when the next of them
 * ends, so an event moves from upcoming to past without anyone publishing.
 */
export const loadEventCards = async (stories: EventStory[], lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const events = withEventTiming(stories);
	const [t, tCountries, nowMs] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		getNowMsUntilNext(events.map(({ timing }) => timing.pastFromMs).toSorted((a, b) => a - b)),
	]);

	return {
		t,
		labels: getEventCardLabels(t),
		cards: events.map((event) => ({
			timing: event.timing,
			event: toEventCardEvent(event, { t, tCountries, lang, currency, nowMs }),
		})),
	};
};

/**
 * A person's past events, newest first: the ones they are listed on or organized as cards, and the organized ones
 * for the list of their contributions.
 */
export const loadPersonEvents = async (personUuid: string, lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const result = await getEventsAction(lang);
	const stories = result.success ? result.data : [];
	const uuidsOf = (matches: (story: EventStory) => boolean) => new Set(stories.filter(matches).map(({ uuid }) => uuid));
	const attended = uuidsOf((story) => isPersonAtEvent(story, personUuid));
	const organized = uuidsOf((story) => isEventOrganizer(story, personUuid));
	if (attended.size === 0 && organized.size === 0) {
		return { pastEvents: undefined, organizedEvents: [] };
	}
	const { cards, labels } = await loadEventCards(
		stories.filter(({ uuid }) => attended.has(uuid) || organized.has(uuid)),
		lang,
		currency,
	);
	const past = sortEventsByStart(
		cards.filter(({ event }) => !event.upcoming),
		'newest',
	);

	return {
		// With the organized ones: their link in the contributions opens the details of the card here
		pastEvents: past.length > 0 ? { events: past.map(({ event }) => event), labels } : undefined,
		organizedEvents: past
			.filter(({ event }) => organized.has(event.id))
			.map(({ event, timing }) => ({
				id: event.id,
				title: event.title,
				date: formatEventDates(timing, lang).date,
				href: event.slug ? eventHref(event.slug) : undefined,
			})),
	};
};
