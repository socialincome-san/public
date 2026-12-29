import { resultFail, resultOk } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getNowMsUntilNext } from '@/lib/utils/now-until';
import { getEventsAction, getEventsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';
import { EventCard } from '@socialincome/design-system/data-display/event-card/event-card';
import { EventList } from '@socialincome/design-system/data-display/event-list/event-list';
import { renderToStaticMarkup } from 'react-dom/server';
import { EventBlock, type EventBlok } from './event';
import { loadPersonEvents } from './event-cards';
import { EventListBlock, type EventListBlok } from './event-list';

jest.mock('@/components/content-blocks/lottie', () => ({
	LottieBlock: () => null,
}));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getEventsAction: jest.fn(),
	getEventsByUuidsAction: jest.fn(),
}));

jest.mock('@/lib/utils/now-until', () => ({
	getNowMsUntilNext: jest.fn(),
}));

jest.mock('@socialincome/design-system/data-display/event-list/event-list', () => ({
	EventList: jest.fn(() => null),
}));

jest.mock('@socialincome/design-system/data-display/event-card/event-card', () => ({
	EventCard: jest.fn(() => null),
}));

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

jest.mock('next-intl/server', () => ({
	getTranslations: jest.fn(() =>
		Promise.resolve((key: string, values?: Record<string, string | number>) =>
			[key, ...Object.values(values ?? {})].join(' '),
		),
	),
}));

const event = (uuid: string, start: string, content: Partial<EventContent> = {}) =>
	createStoryFixture<EventContent>({
		uuid,
		slug: uuid,
		content: { title: uuid, start, component: 'event', _uid: uuid, ...content },
	});

const stories = [
	event('march', '2026-03-10 09:00', { people: ['marc-uuid'], organizers: ['lea-uuid'] }),
	event('october', '2026-10-10 09:00', { winners: ['marc-uuid'] }),
	event('january', '2026-01-10 09:00'),
	event('august', '2026-08-10 09:00', { people: ['marc-uuid'], organizers: ['lea-uuid'] }),
	event('may', '2026-05-10 09:00', { people: ['marc-uuid'] }),
	event('undated', ''),
];
// Between May and August
const NOW = Date.parse('2026-06-15T12:00:00Z');

const renderList = async (fields: Partial<EventListBlok> = {}) => {
	const blok: EventListBlok = { component: 'eventList', _uid: 'list', ...fields };
	const markup = renderToStaticMarkup(await EventListBlock({ blok, lang: 'en', currency: 'CHF' }));

	return { markup, props: jest.mocked(EventList).mock.calls[0]?.[0] };
};

beforeEach(() => {
	jest.clearAllMocks();
	jest.mocked(getEventsAction).mockResolvedValue(resultOk(stories));
	jest.mocked(getNowMsUntilNext).mockResolvedValue(NOW);
});

describe('EventListBlock', () => {
	test('shows upcoming events with the nearest first', async () => {
		const { props } = await renderList({ heading: ' Upcoming ', show: 'upcoming', format: 'wide', viewSwitch: true });

		expect(props?.events.map(({ id }) => id)).toEqual(['august', 'october']);
		expect(props?.heading).toBe('Upcoming');
		expect(props?.format).toBe('wide');
		// Only past events can be shown as a list
		expect(props?.viewSwitch).toBeUndefined();
	});

	test('shows past events with the newest first', async () => {
		const { props } = await renderList({ show: 'past', viewSwitch: true });

		expect(props?.events.map(({ id }) => id)).toEqual(['may', 'march', 'january']);
		expect(props?.format).toBe('poster');
		expect(props?.viewSwitch).toEqual({ label: 'events.view-label', cards: 'events.view-cards', list: 'events.view-list' });
	});

	test('asks for the time again when the next event ends', async () => {
		await renderList();

		const moments = jest.mocked(getNowMsUntilNext).mock.calls[0]?.[0] ?? [];
		expect(moments).toHaveLength(5);
		expect(moments).toEqual(moments.toSorted((a, b) => a - b));
	});

	test('renders nothing, the heading included, without events to show', async () => {
		jest.mocked(getNowMsUntilNext).mockResolvedValue(Date.parse('2030-01-01T00:00:00Z'));
		const { markup } = await renderList({ heading: 'Upcoming', show: 'upcoming' });

		expect(markup).toBe('');
		expect(EventList).not.toHaveBeenCalled();
	});

	test('renders nothing when the events cannot be loaded', async () => {
		jest.mocked(getEventsAction).mockResolvedValue(resultFail('Could not fetch Storyblok stories'));

		expect((await renderList({ show: 'past' })).markup).toBe('');
	});
});

describe('EventBlock', () => {
	const renderBlock = async (fields: Partial<EventBlok>, placement?: 'page' | 'article') => {
		const blok: EventBlok = { component: 'eventBlock', _uid: 'block', ...fields };
		const markup = renderToStaticMarkup(await EventBlock({ blok, lang: 'de', currency: 'CHF', placement }));

		return { markup, props: jest.mocked(EventCard).mock.calls[0]?.[0] };
	};

	beforeEach(() => {
		jest.mocked(getEventsByUuidsAction).mockResolvedValue(resultOk([stories[0]]));
	});

	test('loads the event by its uuid, as a block inside an article only carries that', async () => {
		const { props, markup } = await renderBlock({ event: 'march' }, 'article');

		expect(getEventsByUuidsAction).toHaveBeenCalledWith({ language: 'de', values: ['march'] });
		expect(props?.event.id).toBe('march');
		expect(props?.format).toBe('small');
		expect(markup).toContain('not-prose');
	});

	test('loads an event resolved with its page again, to get its people and photos', async () => {
		const { props } = await renderBlock({ event: stories[0], format: 'poster' });

		expect(getEventsByUuidsAction).toHaveBeenCalledWith({ language: 'de', values: ['march'] });
		expect(props?.format).toBe('poster');
	});

	test('renders nothing without an event or when it is not published', async () => {
		expect((await renderBlock({})).markup).toBe('');
		expect((await renderBlock({ event: '' })).markup).toBe('');
		jest.mocked(getEventsByUuidsAction).mockResolvedValue(resultOk([]));
		expect((await renderBlock({ event: 'march' })).markup).toBe('');
		expect(EventCard).not.toHaveBeenCalled();
	});
});

describe('loadPersonEvents', () => {
	test('lists the past events of a person, newest first', async () => {
		const { pastEvents, organizedEvents } = await loadPersonEvents('marc-uuid', 'en', 'CHF');

		expect(pastEvents?.events.map(({ id }) => id)).toEqual(['may', 'march']);
		expect(pastEvents?.labels.signUp).toBe('events.sign-up');
		expect(organizedEvents).toEqual([]);
	});

	test('lists the past events a person organized, with a link to their card', async () => {
		const { pastEvents, organizedEvents } = await loadPersonEvents('lea-uuid', 'en', 'CHF');

		expect(pastEvents?.events.map(({ id }) => id)).toEqual(['march']);
		expect(organizedEvents).toEqual([{ id: 'march', title: 'march', date: '10 March 2026', href: '?event=march' }]);
	});

	test('has nothing for someone who was at no past event', async () => {
		const nothing = { pastEvents: undefined, organizedEvents: [] };

		expect(await loadPersonEvents('nora-uuid', 'en', 'CHF')).toEqual(nothing);
		jest.mocked(getNowMsUntilNext).mockResolvedValue(Date.parse('2020-01-01T00:00:00Z'));
		expect(await loadPersonEvents('marc-uuid', 'en', 'CHF')).toEqual(nothing);
	});
});
