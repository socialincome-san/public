import type { Article, Gallery, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import { loadMessages } from '@/lib/i18n/messages';
import { TIME_ZONE } from '@/lib/i18n/utils';
import { assetFixture, createStoryFixture, richTextFixture } from '@/lib/storyblok/story-fixture';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';
import { createTranslator } from 'next-intl';
import { isValidElement } from 'react';
import { isPersonAtEvent, toEventCardEvent, withEventTiming } from './event.utils';

jest.mock('@/components/content-blocks/lottie', () => ({
	LottieBlock: () => null,
}));

const createCommonTranslator = async (locale: 'en' | 'de' | 'fr' | 'it') =>
	createTranslator({ locale, messages: await loadMessages(locale), namespace: 'website-common', timeZone: TIME_ZONE });
const createCountriesTranslator = async (locale: 'en' | 'de') =>
	createTranslator({ locale, messages: await loadMessages(locale), namespace: 'countries', timeZone: TIME_ZONE });

const person = (uuid: string, firstName: string, lastName: string) =>
	createStoryFixture<Person>({
		uuid,
		slug: `${firstName}-${lastName}`.toLowerCase(),
		content: {
			firstName,
			lastName,
			fullName: `${firstName} ${lastName}`,
			avatar: assetFixture,
			component: 'person',
			_uid: uuid,
		},
	});
const marc = person('marc-uuid', 'Marc', 'Werner');
const lea = person('lea-uuid', 'Lea', 'Strohm');

const event = (content: Partial<EventContent>, uuid = 'event-uuid') =>
	createStoryFixture<EventContent>({
		uuid,
		slug: 'writathon',
		name: 'Story name',
		content: { title: 'Writathon', start: '2026-05-08 22:00', component: 'event', _uid: 'uid', ...content },
	});

const AFTER = Date.parse('2030-01-01T00:00:00Z');
const BEFORE = Date.parse('2020-01-01T00:00:00Z');

const richText = (text: string) => ({
	...richTextFixture,
	content: [{ type: 'paragraph' as const, content: text ? [{ type: 'text' as const, text }] : [] }],
});

describe('toEventCardEvent', () => {
	let t: Awaited<ReturnType<typeof createCommonTranslator>>;
	let tCountries: Awaited<ReturnType<typeof createCountriesTranslator>>;
	const card = (content: Partial<EventContent>, nowMs = AFTER, translator = t, lang: 'en' | 'de' = 'en') => {
		const [timed] = withEventTiming([event(content)]);

		return toEventCardEvent(timed, { t: translator, tCountries, lang, currency: 'CHF', nowMs });
	};

	beforeAll(async () => {
		[t, tCountries] = await Promise.all([createCommonTranslator('en'), createCountriesTranslator('en')]);
	});

	it('shows a bare event with its date only', () => {
		expect(card({})).toMatchObject({
			id: 'event-uuid',
			slug: 'writathon',
			title: 'Writathon',
			upcoming: false,
			image: undefined,
			day: '9',
			month: 'May 2026',
			place: undefined,
			summary: '9 May 2026',
			time: undefined,
			entry: undefined,
			tags: [],
			note: undefined,
			kind: 'Event',
			openLabel: 'Event: Writathon, 9 May 2026, show details',
			signUpHref: undefined,
			description: undefined,
			facts: [{ label: 'When', lines: ['9 May 2026'] }],
			calendarHref: undefined,
			agendaHref: undefined,
			articleHref: undefined,
			people: [],
			peopleTitle: undefined,
			photos: [],
			photosTitle: undefined,
		});
	});

	it('lists people, guests and photos of a past event', () => {
		const gallery = createStoryFixture<Gallery>({
			content: {
				photos: [
					{ ...assetFixture, id: 1, filename: 'https://a.storyblok.com/f/109655/1200x800/a/one.jpg', alt: 'At the table' },
					{ ...assetFixture, id: 2, filename: 'https://a.storyblok.com/f/109655/800x1200/b/two.jpg' },
					{ ...assetFixture, id: 3, filename: 'https://a.storyblok.com/f/109655/x/c/agenda.pdf' },
				],
				title: 'Writathon',
				component: 'gallery',
				_uid: 'gallery',
			},
		});
		const journalArticle = createStoryFixture<Article>({
			slug: 'writing-together',
			content: {
				image: assetFixture,
				title: 'Writing together',
				content: richTextFixture,
				author: 'author-uuid',
				type: 'type-uuid',
				component: 'article',
				_uid: 'article',
			},
		});
		const result = card({
			end: '2026-05-09 22:00',
			allDay: true,
			place: 'Progr, Bern',
			city: 'Bern',
			people: [marc, lea],
			guests: 'Anne Buzzell\n\n  Jrene  ',
			gallery,
			journalArticle,
			agenda: { ...assetFixture, filename: 'https://a.storyblok.com/f/109655/x/d/agenda.pdf' },
		});

		expect(result).toMatchObject({
			day: '9–10',
			place: 'Progr, Bern',
			summary: '9–10 May 2026, Bern',
			tags: [],
			note: '4 people',
			peopleTitle: '4 people took part',
			showAllPeopleLabel: 'Show all 4 people',
			photosTitle: '2 photos',
			showAllPhotosLabel: 'Show all 2 photos',
			agendaHref: 'https://a.storyblok.com/f/109655/x/d/agenda.pdf',
			articleHref: '/en/chf/journal/writing-together',
		});
		expect(result.people).toEqual([
			{ firstName: 'Marc', lastName: 'Werner', imageSrc: undefined, href: '/en/chf/person/marc-werner' },
			{ firstName: 'Lea', lastName: 'Strohm', imageSrc: undefined, href: '/en/chf/person/lea-strohm' },
			{ firstName: 'Anne', lastName: 'Buzzell' },
			{ firstName: 'Jrene', lastName: undefined },
		]);
		expect(result.photos.map(({ alt, openLabel, detailSrc }) => ({ alt, openLabel, detailSrc }))).toEqual([
			{
				alt: 'At the table',
				openLabel: 'Open photo 1 of 2: At the table',
				detailSrc: 'https://a.storyblok.com/f/109655/1200x800/a/one.jpg',
			},
			{
				alt: 'Photo 2 of 2',
				openLabel: 'Open photo 2 of 2',
				detailSrc: 'https://a.storyblok.com/f/109655/800x1200/b/two.jpg',
			},
		]);
	});

	it('leaves out a person, a gallery and an article that are not published', () => {
		const result = card({
			people: ['unpublished-uuid', marc],
			winners: ['unpublished-uuid'],
			gallery: 'unpublished-uuid',
			journalArticle: 'unpublished-uuid',
			hangout: true,
		});

		expect(result.people).toHaveLength(1);
		expect(result.peopleTitle).toBe('1 person took part');
		expect(result.photos).toEqual([]);
		expect(result.articleHref).toBeUndefined();
		expect(result.tags).toEqual([{ label: 'Hangout', hint: 'An informal meetup run by our team members' }]);
		expect(result.facts.map(({ label }) => label)).toEqual(['When']);
	});

	it('names the winner of a past hangout in the details, not on the card', () => {
		const result = card({ hangout: true, winners: [marc], people: [marc], city: 'Zurich', online: true });

		expect(result.tags).toEqual([{ label: 'Hangout', hint: 'An informal meetup run by our team members' }]);
		expect(result.note).toBe('1 person');
		expect(result.summary).toBe('9 May 2026, Zurich and online');
		expect(result.facts).toEqual([
			{ label: 'When', lines: ['9 May 2026'] },
			{ label: 'Where', lines: ['Zurich and online'] },
			{
				label: 'Winner',
				lines: [],
				people: [{ firstName: 'Marc', lastName: 'Werner', imageSrc: undefined, href: '/en/chf/person/marc-werner' }],
			},
		]);
	});

	it('names several winners, without the ones that are not published', () => {
		const winnersFact = (content: Parameters<typeof card>[0]) =>
			card(content).facts.find(({ label }) => label.startsWith('Winner'));

		expect(winnersFact({ winners: [marc, lea, 'unpublished-uuid'] })).toMatchObject({
			label: 'Winners',
			people: [{ firstName: 'Marc' }, { firstName: 'Lea' }],
		});
		expect(winnersFact({ winners: ['unpublished-uuid'] })).toBeUndefined();
	});

	it('lists the winners first among the people, also one who is not listed there', () => {
		const names = (...args: Parameters<typeof card>) =>
			card(...args).people.map(({ firstName, winner }) => (winner ? `${firstName} (winner)` : firstName));

		expect(names({ people: [marc, lea], winners: [lea] })).toEqual(['Lea (winner)', 'Marc']);
		expect(names({ people: [marc], winners: [lea] })).toEqual(['Lea (winner)', 'Marc']);
		expect(names({ people: [marc, lea], winners: [lea] }, BEFORE)).toEqual(['Marc', 'Lea']);
	});

	it('reads the attendance from its field, and from the "Online" tick of an older event', () => {
		expect(card({}).attendance).toBeUndefined();
		expect(card({ city: 'Zurich' }).attendance).toBe('In person');
		expect(card({ online: true })).toMatchObject({ attendance: 'Online', place: 'Online' });
		expect(card({ city: 'Zurich', online: true })).toMatchObject({ attendance: 'Hybrid', place: 'Zurich and online' });
		expect(card({ city: 'Zurich', attendance: 'hybrid' })).toMatchObject({
			attendance: 'Hybrid',
			place: 'Zurich and online',
			note: 'In person and online',
		});
		expect(card({ attendance: 'online' })).toMatchObject({ attendance: 'Online', place: 'Online' });
		// The field wins over the tick
		expect(card({ city: 'Zurich', online: true, attendance: 'in-person' })).toMatchObject({
			attendance: 'In person',
			place: 'Zurich',
		});
	});

	it('names the country below the place, in the details only', () => {
		const result = card({ place: 'Kino Houdini, Zurich', city: 'Zurich', country: 'ch' });

		expect(result.facts).toContainEqual({ label: 'Where', lines: ['Kino Houdini, Zurich', 'Switzerland'] });
		expect(result).toMatchObject({ place: 'Kino Houdini, Zurich', summary: '9 May 2026, Zurich' });
		expect(card({ country: 'CH' }).facts).toContainEqual({ label: 'Where', lines: ['Switzerland'] });
		expect(card({ country: 'nowhere' }).facts.map(({ label }) => label)).toEqual(['When']);
	});

	it('leaves the people out of the note when their faces show next to it', () => {
		const avatar = { ...assetFixture, filename: 'https://a.storyblok.com/f/109655/800x800/p/marc.jpg' };
		const marcWithPortrait = createStoryFixture<Person>({ ...marc, content: { ...marc.content, avatar } });

		expect(card({ people: [marcWithPortrait, lea] }).note).toBeUndefined();
		expect(card({ people: [marc, lea] }).note).toBe('2 people');
	});

	it('keeps the place of the poster short when the note says it is also online', () => {
		const result = card({ place: 'Zollhaus, Zurich', city: 'Zurich', online: true });

		expect(result).toMatchObject({
			place: 'Zollhaus, Zurich and online',
			shortPlace: 'Zollhaus, Zurich',
			note: 'In person and online',
		});
		expect(card({ online: true })).toMatchObject({ place: 'Online', summary: '9 May 2026, Online', note: undefined });
	});

	it('offers the sign-up, the calendar file, the time and the entry while an event is upcoming', () => {
		const content: Partial<EventContent> = {
			start: '2027-06-12 14:00',
			end: '2027-06-12 22:00',
			place: 'Mythenquai, Zurich',
			city: 'Zurich',
			openToEveryone: true,
			price: '15',
			people: [marc, lea],
			description: '  An evening by the lake.  ',
			image: { ...assetFixture, filename: 'https://a.storyblok.com/f/109655/1600x900/e/lake.jpg', alt: 'Lake Zurich' },
			signUpLink: { id: '', fieldtype: 'multilink', linktype: 'url', url: 'https://example.org/sign-up', cached_url: '' },
		};

		expect(card(content, BEFORE)).toMatchObject({
			upcoming: true,
			kind: 'Upcoming event',
			image: { alt: 'Lake Zurich' },
			time: 'Saturday, 4 pm to midnight',
			// The space in a price does not break
			entry: 'Open to everyone, CHF\u00a015',
			note: '2 planning to come',
			peopleTitle: 'Planning to come',
			description: 'An evening by the lake.',
			signUpHref: 'https://example.org/sign-up',
			calendarHref: '/api/events/event-uuid/calendar?lang=en',
			facts: [
				{ label: 'When', lines: ['12 June 2027', 'Saturday, 4 pm to midnight'] },
				{ label: 'Where', lines: ['Mythenquai, Zurich'] },
				{ label: 'Entry', lines: ['Open to everyone, CHF\u00a015'] },
			],
		});
		// Once it is over, the same event tells who was there
		expect(card(content, AFTER)).toMatchObject({
			upcoming: false,
			time: undefined,
			entry: undefined,
			calendarHref: undefined,
			note: '2 people',
			peopleTitle: '2 people took part',
		});
	});

	it.each([
		[{ price: '' }, undefined],
		[{ price: '0' }, 'Free'],
		[{ price: 0 }, 'Free'],
		[{ price: '0', openToEveryone: true }, 'Open to everyone, free'],
		[{ openToEveryone: true }, 'Open to everyone'],
		[{ price: '20', currency: 'EUR' as const }, 'EUR 20'],
	])('writes the entry of %j', (content, entry) => {
		expect(card(content, BEFORE).entry?.replace(/\s/g, ' ')).toBe(entry);
	});

	it('hands the description on as formatted text, and leaves out an emptied one', () => {
		const { description } = card({ description: richText('An evening by the lake.') });

		expect(isValidElement(description)).toBe(true);
		expect(card({ description: richText('') }).description).toBeUndefined();
	});

	it('hides the sign-up without a link', () => {
		expect(
			card({ signUpLink: { id: '', fieldtype: 'multilink', linktype: 'story', url: '', cached_url: '' } }, BEFORE)
				.signUpHref,
		).toBeUndefined();
	});

	it('shows the city where no place is given, and the place where no city is', () => {
		expect(card({ city: 'Bern' })).toMatchObject({ place: 'Bern', summary: '9 May 2026, Bern' });
		expect(card({ place: 'Progr, Bern' })).toMatchObject({ place: 'Progr, Bern', summary: '9 May 2026, Progr, Bern' });
	});

	it('falls back to the name of the story without a title', () => {
		expect(card({ title: ' ' }).title).toBe('Story name');
	});

	it('writes German with "ss" and the informal "du"', async () => {
		const german = await createCommonTranslator('de');
		const result = card(
			{ start: '2027-06-12 14:00', end: '2027-06-12 22:00', openToEveryone: true, price: '0', people: [marc, lea] },
			BEFORE,
			german,
			'de',
		);

		expect(result).toMatchObject({
			summary: '12. Juni 2027',
			time: 'Samstag, 16 Uhr bis Mitternacht',
			entry: 'Offen für alle, kostenlos',
			note: '2 wollen dabei sein',
		});
	});
});

describe('event texts', () => {
	it.each(['de', 'fr', 'it'] as const)('has every English text in %s', async (locale) => {
		const [english, other] = await Promise.all([loadMessages('en'), loadMessages(locale)]);

		expect(Object.keys(other['website-common'].events)).toEqual(Object.keys(english['website-common'].events));
		expect(JSON.stringify(other['website-common'].events)).not.toContain('ß');
	});
});

describe('isPersonAtEvent', () => {
	it('finds a person among the people and the winners, published or not', () => {
		expect(isPersonAtEvent(event({ people: [marc, 'lea-uuid'] }), 'marc-uuid')).toBe(true);
		expect(isPersonAtEvent(event({ people: [marc, 'lea-uuid'] }), 'lea-uuid')).toBe(true);
		expect(isPersonAtEvent(event({ winners: [lea] }), 'lea-uuid')).toBe(true);
		expect(isPersonAtEvent(event({ winners: [marc, 'lea-uuid'] }), 'lea-uuid')).toBe(true);
		expect(isPersonAtEvent(event({ people: [marc] }), 'lea-uuid')).toBe(false);
		expect(isPersonAtEvent(event({}), 'lea-uuid')).toBe(false);
	});
});

describe('withEventTiming', () => {
	it('leaves out events without a readable start', () => {
		expect(withEventTiming([event({ start: '' }), event({}, 'kept')]).map(({ story }) => story.uuid)).toEqual(['kept']);
	});
});
