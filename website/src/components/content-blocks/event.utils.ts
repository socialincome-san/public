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
	getOptionCode,
	isResolvedRelation,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';
import type { EventCardEvent, EventCardLabels } from '@socialincome/design-system/data-display/event-card/event-card';
import type { ISbStoryData } from '@storyblok/js';
import type { useTranslations } from 'next-intl';
import { createElement, type ReactNode } from 'react';

type CommonTranslator = ReturnType<typeof useTranslations<'website-common'>>;
type CountriesTranslator = ReturnType<typeof useTranslations<'countries'>>;

export type EventStory = ISbStoryData<EventContent>;
export type TimedEvent = { story: EventStory; timing: EventTiming };

type Options = {
	t: CommonTranslator;
	tCountries: CountriesTranslator;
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

const includesPerson = (people: (ISbStoryData<Person> | string)[] | undefined, personUuid: string) =>
	(people ?? []).some((person) => (typeof person === 'string' ? person : person.uuid) === personUuid);

/** Whether a person is listed on an event, as a participant or as a winner. */
export const isPersonAtEvent = ({ content }: EventStory, personUuid: string) =>
	includesPerson(content.people, personUuid) || includesPerson(content.winners, personUuid);

/** Whether a person organized an event. */
export const isEventOrganizer = ({ content }: EventStory, personUuid: string) =>
	includesPerson(content.organizers, personUuid);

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

// Events from before the field only have the "Online" tick: hybrid with a place, online without one
const getAttendance = ({ attendance, online }: EventContent, hasAddress: boolean) => {
	if (attendance) {
		return attendance;
	}
	if (online) {
		return hasAddress ? 'hybrid' : 'online';
	}

	return hasAddress ? 'in-person' : undefined;
};

type NoteFacts = {
	upcoming: boolean;
	peopleCount: number;
	hasFaces: boolean;
	inPersonAndOnline: boolean;
};

// One short line next to the faces and the badges: what makes this event worth a click
const getNote = ({ upcoming, peopleCount, hasFaces, inPersonAndOnline }: NoteFacts, t: CommonTranslator) => {
	if (upcoming && peopleCount > 0) {
		return t('events.planning-count', { count: peopleCount });
	}
	// The faces next to the note already count the people; without a portrait there are none
	if (peopleCount > 0 && !upcoming && !hasFaces) {
		return t('events.people-count', { count: peopleCount });
	}

	return inPersonAndOnline ? t('events.in-person-and-online') : undefined;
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
	const { t, tCountries, lang, currency, nowMs } = options;
	const { content } = story;
	const title = nonEmpty(content.title) ?? story.name;
	const upcoming = !isEventPast(timing, nowMs);
	const dates = formatEventDates(timing, lang);

	// The place is the whole line ("Progr, Bern"), the city its short form for the small card
	const city = nonEmpty(content.city);
	const address = nonEmpty(content.place) ?? city;
	const attendance = getAttendance(content, address !== undefined);
	const withOnline = (place: string | undefined) => {
		if (attendance === 'hybrid' && place) {
			return t('events.place-and-online', { place });
		}

		return place ?? (attendance === 'online' || attendance === 'hybrid' ? t('events.online') : undefined);
	};
	const attendanceLabels = {
		'in-person': t('events.attendance-in-person'),
		online: t('events.online'),
		hybrid: t('events.attendance-hybrid'),
	};
	const place = withOnline(address);
	const summaryPlace = withOnline(city ?? address);

	const countryCode = toCountryCode(getOptionCode(content.country));
	const country = countryCode ? tCountries(countryCode) : undefined;
	const whereLines = [place, country].filter((line) => line !== undefined);

	const toEventPerson = (person: ISbStoryData<Person>) => {
		const { firstName, lastName, image, href } = getPersonPillProps(person, lang, currency);

		return { firstName, lastName, imageSrc: image?.src, href };
	};
	const winnerStories = upcoming ? [] : (content.winners ?? []).filter(isPerson);
	const winnerUuids = new Set(winnerStories.map(({ uuid }) => uuid));
	const winners = winnerStories.map(toEventPerson);
	const people = [
		// A winner took part, listed among the people or not
		...winners.map((winner) => ({ ...winner, winner: true })),
		...(content.people ?? [])
			.filter(isPerson)
			.filter(({ uuid }) => !winnerUuids.has(uuid))
			.map(toEventPerson),
		...getGuests(content.guests),
	];
	const photos = isResolvedRelation(content.gallery)
		? toGalleryPhotos(content.gallery.content.photos ?? [], { width: PHOTO_TILE_SIZE, height: PHOTO_TILE_SIZE }, t)
		: [];

	const note = getNote(
		{
			upcoming,
			peopleCount: people.length,
			hasFaces: people.some((person) => 'imageSrc' in person && Boolean(person.imageSrc)),
			inPersonAndOnline: attendance === 'hybrid' && address !== undefined,
		},
		t,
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
					photoId: photos.find(({ detailSrc }) => detailSrc === imageFile)?.id,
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
		attendance: attendance ? attendanceLabels[attendance] : undefined,
		tags: content.hangout ? [{ label: t('events.hangout'), hint: t('events.hangout-description') }] : [],
		note,
		kind,
		openLabel: t('events.open', { kind, title, date: dates.date }),
		signUpHref: signUpHref === '#' ? undefined : signUpHref,
		description: getDescription(content.description),
		facts: [
			{ label: t('events.fact-when'), lines: time ? [dates.date, time] : [dates.date] },
			...(whereLines.length > 0 ? [{ label: t('events.fact-where'), lines: whereLines }] : []),
			...(entry ? [{ label: t('events.fact-entry'), lines: [entry] }] : []),
			...(winners.length > 0
				? [{ label: t('events.fact-winner', { count: winners.length }), lines: [], people: winners }]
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
