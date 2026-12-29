import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { EventCard } from './event-card';
import {
	bareEvent,
	eventLabels,
	hangoutEvent,
	manyPhotosEvent,
	onlineEvent,
	pastEvent,
	upcomingEvent,
} from './event-fixtures';

const meta = {
	title: 'Data Display/EventCard',
	component: EventCard,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'An event in one of four formats. `wide` is a dark panel with the day in large, the actions and the photo. `poster` is the photo in 4:5 with the date on a white tile; upcoming events add their entry as a mint pill. `small` is a compact card for running text and lists, with a label that says whether the event is still to come. `row` is one line of a list view. A click opens the details in a dialog, a bottom drawer on phones: the text, a sentence or formatted paragraphs and lists, with the actions, then the people, then the photos, which open in the full-screen viewer. Whatever an event does not have is left out; without a photo the card shows a soft gradient of brand blue and cream. Sign-up and calendar file only show for upcoming events.',
			},
		},
	},
	args: {
		event: pastEvent,
		labels: eventLabels,
	},
} satisfies Meta<typeof EventCard>;

export default meta;

type Story = StoryObj<typeof meta>;

const narrow: Story['decorators'] = [
	(Story) => (
		<div className="max-w-sm">
			<Story />
		</div>
	),
];

const medium: Story['decorators'] = [
	(Story) => (
		<div className="max-w-xl">
			<Story />
		</div>
	),
];

export const Small: Story = { decorators: medium };

export const SmallUpcoming: Story = {
	args: { event: upcomingEvent },
	decorators: medium,
};

export const SmallWithoutPhoto: Story = {
	args: { event: bareEvent },
	decorators: medium,
};

export const Poster: Story = {
	args: { format: 'poster' },
	decorators: narrow,
};

export const PosterUpcoming: Story = {
	args: { format: 'poster', event: upcomingEvent },
	decorators: narrow,
};

export const PosterWithoutPhoto: Story = {
	args: { format: 'poster', event: onlineEvent },
	decorators: narrow,
};

export const PosterWithOneFace: Story = {
	args: { format: 'poster', event: hangoutEvent },
	decorators: narrow,
};

export const Wide: Story = {
	args: { format: 'wide', event: upcomingEvent },
};

export const WideWithoutSignUp: Story = {
	args: {
		format: 'wide',
		event: { ...upcomingEvent, signUpHref: undefined, entry: undefined, note: undefined, people: [] },
	},
};

export const WidePast: Story = {
	args: { format: 'wide', event: manyPhotosEvent },
};

export const WideWithoutPhoto: Story = {
	args: { format: 'wide', event: bareEvent },
};

export const Row: Story = {
	args: { format: 'row' },
	decorators: [
		(Story) => (
			<div className="bg-card shadow-card overflow-hidden rounded-3xl">
				<Story />
			</div>
		),
	],
};

export const DetailsPast: Story = {
	args: { defaultOpen: true },
	decorators: medium,
};

export const DetailsUpcoming: Story = {
	args: { event: upcomingEvent, defaultOpen: true },
	decorators: medium,
};

export const DetailsFormattedText: Story = {
	args: {
		event: {
			...upcomingEvent,
			description: (
				<>
					<p className="my-4">
						An evening by the lake with <strong>food, music and a short update</strong> on our work.
					</p>
					<ul className="my-4 list-disc space-y-1 pl-6">
						<li>Doors open at 4 pm</li>
						<li>
							Bring a friend, and read{' '}
							<a className="underline" href="#">
								how to get there
							</a>
						</li>
					</ul>
				</>
			),
		},
		defaultOpen: true,
	},
	decorators: medium,
};

export const DetailsManyPhotos: Story = {
	args: { event: manyPhotosEvent, defaultOpen: true },
	decorators: medium,
};

export const DetailsHangout: Story = {
	args: { event: hangoutEvent, defaultOpen: true },
	decorators: medium,
};

export const DetailsWithoutPhoto: Story = {
	args: { event: bareEvent, defaultOpen: true },
	decorators: medium,
};
