import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SeriesCard } from './series-card';

const byline = {
	people: [{ name: 'Amara Kamara', imageSrc: '/assets/storybook/placeholder-portrait.svg' }],
	label: 'Amara Kamara',
};

const publishedItems = [
	{
		id: 'part-1',
		title: 'They’ll just spend it on booze',
		description: 'Thirty studies across three continents. The booze myth did not survive a single one.',
		byline,
		href: '#part-1',
	},
	{
		id: 'part-2',
		title: 'They’ll just stop working',
		description: 'Give people money and they’ll put their feet up. The labour data tells a different story.',
		byline,
		href: '#part-2',
	},
];

const meta = {
	title: 'Data Display/Series Card',
	component: SeriesCard,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A numbered series on one theme: a title, a short lead and an introduction beside the list of its parts. Selecting a part opens its teaser on a white surface and closes the one before. Parts without a link are announced as upcoming. The layout follows the width of the container.',
			},
		},
	},
	args: {
		label: 'Highlighted series',
		title: 'Five sticky myths of cash transfers',
		description: 'The first hurdle isn’t the work itself. One myth at a time, against the evidence.',
		items: [
			...publishedItems,
			{ id: 'part-3', title: 'Myth three, in the works' },
			{ id: 'part-4', title: 'Myth four, in the works' },
			{ id: 'part-5', title: 'Myth five, in the works' },
		],
		introduction: { label: 'Read the introduction', href: '#introduction' },
		progressLabel: '2 of 5 published',
		linkLabel: 'Read article',
		upcomingLabel: 'Coming soon',
	},
} satisfies Meta<typeof SeriesCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Narrow: Story = {
	render: (args) => (
		<div className="w-80">
			<SeriesCard {...args} />
		</div>
	),
};

export const Complete: Story = {
	args: { items: publishedItems, progressLabel: undefined },
};

export const WithoutIntroduction: Story = {
	args: { description: undefined, introduction: undefined, progressLabel: undefined },
};
