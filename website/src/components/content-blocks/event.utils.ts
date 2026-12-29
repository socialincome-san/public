import { toGalleryPhotos } from '@/components/content-blocks/gallery.utils';
import { getPersonPillProps } from '@/components/content-blocks/people-pill.utils';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	type EventTiming,
	formatEventDates,
	formatEventPrice,
	getEventTimeParts,
	getEventTiming,
	isEventPast,
	parseEventPrice,
} from '@/lib/storyblok/storyblok-event';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import {
	createWebsiteJournalArticleLink,
	formatStoryblokUrl,
	getPersonDisplayName,
	isResolvedRelation,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';
import type { EventCardEvent, EventCardLabels } from '@socialincome/design-system/data-display/event-card/event-card';
import type { ISbStoryData } from '@storyblok/js';
import type { useTranslations } from 'next-intl';
import { createElement, type ReactNode } from 'react';

type CommonTranslator = ReturnType<typeof useTranslations<'website-common'>>;

export type EventStory = ISbStoryData<EventContent>;
export type TimedEvent = { story: EventStory; timing: EventTiming };

type Options = {
	t: CommonTranslator;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	nowMs: number;
};

const PHOTO_TILE_SIZE = 400;

/** Events without a readable start cannot be placed in time and are left out. */
export const withEventTiming = (stories: EventStory[]): TimedEvent[] =>
	stories.flatMap((story) => {
		const timing = getEventTiming(story.content);

		return timing ? [{ story, timing }] : [];
	});

// An unpublished person stays a bare uuid on the live site
const isPerson = (person: ISbStoryData<Person> | string | undefined): person is ISbStoryData<Person> =>
	typeof person !== 'string' && isResolvedRelation(person);

/** Whether a person is listed on an event, as a participant or as a winner. */
export const isPersonAtEvent = ({ content }: EventStory, personUuid: string) =>
	[...(content.people ?? []), ...(content.winners ?? [])].some(
		(person) => (typeof person === 'string' ? person : person.uuid) === personUuid,
	);

const nonEmpty = (text: string | null | undefined) => {
	const trimmed = text?.trim();

	return trimmed?.length ? trimmed : undefined;
};

// An emptied rich text field still holds a paragraph
const getDescription = (description: EventContent['description']): ReactNode => {
	if (!description || !storyblokRichtextToPlainText(description)) {
		return undefined;
	}

	return typeof description === 'string'
		? description.trim()
		: createElement(RichTextRenderer, { richTextDocument: description });
};

const getGuests = (guests: string | undefined) =>
	(guests ?? '')
		.split('\n')
		.map((name) => name.trim())
		.filter(Boolean)
		.map((name) => {
			const [firstName, ...rest] = name.split(/\s+/);

			return { firstName, lastName: nonEmpty(rest.join(' ')) };
		});

const getTime = (timing: EventTiming, { t, lang }: Options) => {
	const parts = getEventTimeParts(timing, lang);
	if (!parts) {
		return undefined;
	}
	const { weekday, start, end } = parts;
	if (parts.endsAtMidnight) {
		return t('events.time-to-midnight', { weekday, start });
	}

	return end ? t('events.time-range', { weekday, start, end }) : t('events.time-from', { weekday, start });
};

const getEntry = ({ openToEveryone, price: priceField, currency }: EventContent, { t, lang }: Options) => {
	const price = parseEventPrice(priceField);
	if (price === undefined) {
		return openToEveryone ? t('events.entry-open') : undefined;
	}
	if (price === 0) {
		return openToEveryone ? t('events.entry-open-free') : t('events.entry-free');
	}
	const priceLabel = formatEventPrice(price, currency?.length ? currency : 'CHF', lang);

	return openToEveryone ? t('events.entry-open-price', { price: priceLabel }) : priceLabel;
};

type NoteFacts = {
	upcoming: boolean;
	peopleCount: number;
	photoCount: number;
	hangout: boolean;
	winnerNames: string[];
	inPersonAndOnline: boolean;
};

// One short line next to the faces: what makes this event worth a click
const getNote = (
	{ upcoming, peopleCount, photoCount, hangout, winnerNames, inPersonAndOnline }: NoteFacts,
	{ t, lang }: Options,
) => {
	if (upcoming && peopleCount > 0) {
		return t('events.planning-count', { count: peopleCount });
	}
	if (hangout) {
		return winnerNames.length > 0 && !upcoming
			? t('events.hangout-won-by', { name: new Intl.ListFormat(lang, { type: 'conjunction' }).format(winnerNames) })
			: t('events.hangout');
	}
	const people = peopleCount > 0 && !upcoming ? t('events.people-count', { count: peopleCount }) : undefined;
	const photos = photoCount > 0 ? t('events.photos-count', { count: photoCount }) : undefined;
	if (people && photos) {
		return t('events.people-and-photos', { people, photos });
	}

	return people ?? photos ?? (inPersonAndOnline ? t('events.in-person-and-online') : undefined);
};

export const getEventCardLabels = (t: CommonTranslator): EventCardLabels => ({
	signUp: t('events.sign-up'),
	details: t('events.details'),
	addToCalendar: t('events.add-to-calendar'),
	agenda: t('events.agenda'),
	journalArticle: t('events.journal-article'),
	copyLink: t('events.copy-link'),
	linkCopied: t('events.link-copied'),
	andYou: t('events.and-you'),
	close: t('photo-gallery.close'),
	previousPhoto: t('photo-gallery.previous'),
	nextPhoto: t('photo-gallery.next'),
});

/**
 * An event as the cards and the details dialog show it. Whatever has no data is left out, and so is a person, a
 * gallery or an article that is not published.
 */
export const toEventCardEvent = ({ story, timing }: TimedEvent, options: Options): EventCardEvent => {
	const { t, lang, currency, nowMs } = options;
	const { content } = story;
	const title = nonEmpty(content.title) ?? story.name;
	const upcoming = !isEventPast(timing, nowMs);
	const dates = formatEventDates(timing, lang);

	// The place is the whole line ("Progr, Bern"), the city its short form for the small card
	const city = nonEmpty(content.city);
	const address = nonEmpty(content.place) ?? city;
	const withOnline = (place: string | undefined) => {
		if (!content.online) {
			return place;
		}

		return place ? t('events.place-and-online', { place }) : t('events.online');
	};
	const place = withOnline(address);
	const summaryPlace = withOnline(city ?? address);

	const winnerNames = (content.winners ?? []).filter(isPerson).map(getPersonDisplayName);
	const people = [
		...(content.people ?? []).filter(isPerson).map((person) => {
			const { firstName, lastName, image, href } = getPersonPillProps(person, lang, currency);

			return { firstName, lastName, imageSrc: image?.src, href };
		}),
		...getGuests(content.guests),
	];
	const photos = isResolvedRelation(content.gallery)
		? toGalleryPhotos(content.gallery.content.photos ?? [], { width: PHOTO_TILE_SIZE, height: PHOTO_TILE_SIZE }, t)
		: [];

	const note = getNote(
		{
			upcoming,
			peopleCount: people.length,
			photoCount: photos.length,
			hangout: Boolean(content.hangout),
			winnerNames,
			inPersonAndOnline: Boolean(content.online && address),
		},
		options,
	);
	const time = upcoming ? getTime(timing, options) : undefined;
	const entry = upcoming ? getEntry(content, options) : undefined;
	const kind = upcoming ? t('events.kind-upcoming') : t('events.kind-past');
	const signUpHref = resolveStoryblokLink(content.signUpLink, lang, currency);
	const imageFile = content.image?.filename;

	return {
		id: story.uuid,
		slug: story.slug,
		title,
		upcoming,
		image: imageFile
			? {
					src: formatStoryblokUrl(imageFile, 3, 2, content.image?.focus),
					portraitSrc: formatStoryblokUrl(imageFile, 4, 5, content.image?.focus),
					squareSrc: formatStoryblokUrl(imageFile, 1, 1, content.image?.focus),
					alt: nonEmpty(content.image?.alt) ?? '',
				}
			: undefined,
		day: dates.day,
		month: dates.month,
		monthLong: dates.monthLong,
		place,
		// The poster has one line for the place, and its note already says "In person and online"
		shortPlace: note === t('events.in-person-and-online') ? address : undefined,
		summary: summaryPlace ? t('events.summary', { date: dates.date, place: summaryPlace }) : dates.date,
		time,
		entry,
		note,
		kind,
		openLabel: t('events.open', { kind, title, date: dates.date }),
		signUpHref: signUpHref === '#' ? undefined : signUpHref,
		description: getDescription(content.description),
		facts: [
			{ label: t('events.fact-when'), lines: time ? [dates.date, time] : [dates.date] },
			...(place ? [{ label: t('events.fact-where'), lines: [place] }] : []),
			...(entry ? [{ label: t('events.fact-entry'), lines: [entry] }] : []),
			...(content.hangout ? [{ label: t('events.fact-hangout'), lines: [t('events.hangout-description')] }] : []),
			...(winnerNames.length > 0 && !upcoming
				? [{ label: t('events.fact-winner', { count: winnerNames.length }), lines: winnerNames }]
				: []),
		],
		calendarHref: upcoming ? `/api/events/${story.uuid}/calendar?lang=${lang}` : undefined,
		agendaHref: nonEmpty(content.agenda?.filename),
		articleHref: isResolvedRelation(content.journalArticle)
			? createWebsiteJournalArticleLink(content.journalArticle.slug, lang, currency)
			: undefined,
		people,
		peopleTitle:
			people.length > 0
				? upcoming
					? t('events.planning-title')
					: t('events.took-part', { count: people.length })
				: undefined,
		showAllPeopleLabel: t('events.show-all-people', { count: people.length }),
		showFewerPeopleLabel: t('events.show-fewer-people'),
		photos,
		photosTitle: photos.length > 0 ? t('events.photos-count', { count: photos.length }) : undefined,
		showAllPhotosLabel: t('events.show-all-photos', { count: photos.length }),
		showFewerPhotosLabel: t('events.show-fewer-photos'),
	};
};
