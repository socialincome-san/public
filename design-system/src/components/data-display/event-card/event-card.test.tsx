import { type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { EventList } from '../event-list/event-list';
import { EventCard } from './event-card';
import { bareEvent, eventLabels, pastEvent, upcomingEvent } from './event-fixtures';

jest.mock('next/image', () => ({
	__esModule: true,
	default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

jest.mock('next/link', () => ({
	__esModule: true,
	default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

describe('EventCard', () => {
	it('offers the sign-up of an upcoming event', () => {
		const html = renderToString(<EventCard event={upcomingEvent} format="wide" labels={eventLabels} />);

		expect(html).toContain('href="#sign-up"');
		expect(html).toContain('Sign up');
	});

	it('hides the sign-up once the event is over, also when it still has a link', () => {
		const html = renderToString(
			<EventCard event={{ ...upcomingEvent, upcoming: false }} format="wide" labels={eventLabels} />,
		);

		expect(html).not.toContain('Sign up');
		expect(html).toContain('Details');
	});

	it('shows at most three faces, and only people with a portrait', () => {
		const html = renderToString(<EventCard event={pastEvent} format="poster" labels={eventLabels} />);

		// Each face renders its initials as fallback: AS, MW and JF of eleven people, then the circle for the other eight
		expect(html.match(/<span class="[^"]*rounded-full font-medium[^"]*"/g)?.length).toBe(4);
		expect(html).toMatch(/\+(<!-- -->)?8</);
	});

	it.each(['wide', 'poster', 'small', 'row'] as const)('renders a %s card of an event with nothing optional', (format) => {
		const html = renderToString(<EventCard event={bareEvent} format={format} labels={eventLabels} />);

		expect(html).toContain(bareEvent.title);
		expect(html).not.toContain('undefined');
		expect(html).not.toContain('<img');
	});
});

describe('EventList', () => {
	it('renders nothing without events, the heading included', () => {
		expect(renderToString(<EventList heading="Upcoming" events={[]} labels={eventLabels} />)).toBe('');
	});
});
