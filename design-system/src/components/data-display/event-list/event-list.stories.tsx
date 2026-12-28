import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { eventLabels, pastEvent, pastEvents, upcomingEvent } from '../event-card/event-fixtures';
import { EventList } from './event-list';

const viewSwitch = { label: 'Show past events as', cards: 'Cards', list: 'List' };

const meta = {
	title: 'Data Display/EventList',
	component: EventList,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'Events under a heading: `wide` cards below each other, e.g. for what is coming up, or a grid of `poster` cards. With `viewSwitch`, visitors can change from the cards to a compact list. A list without events renders nothing, the heading included.',
			},
		},
	},
	args: {
		heading: 'What you missed',
		events: pastEvents,
		labels: eventLabels,
	},
} satisfies Meta<typeof EventList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Posters: Story = {};

export const WithViewSwitch: Story = {
	args: { viewSwitch },
};

export const Wide: Story = {
	args: { heading: 'Upcoming', format: 'wide', events: [upcomingEvent] },
};

export const WithoutHeading: Story = {
	args: { heading: undefined, events: [pastEvent] },
};

export const Empty: Story = {
	args: { events: [] },
	parameters: {
		docs: { description: { story: 'Without events nothing shows, so a page never has a heading above an empty space.' } },
	},
};
