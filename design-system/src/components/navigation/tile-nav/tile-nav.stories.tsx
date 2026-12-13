import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TileNav } from './tile-nav';

const portrait = '/assets/storybook/placeholder-portrait.svg';

const people = [
	{ name: 'Aminata Kamara', imageSrc: portrait },
	{ name: 'Lukas Meier' },
	{ name: 'Sara Rossi', imageSrc: portrait },
];

const items = [
	{ href: '#all', title: 'All', description: 'Everything, newest first', count: 48, people },
	{ href: '#perspectives', title: 'Perspectives', description: 'Essays and opinions from our team', count: 17, people },
	{
		href: '#field-notes',
		title: 'Field Notes',
		description: 'Reports from Sierra Leone, Ghana and Liberia',
		count: 12,
		people: people.slice(0, 2),
	},
	{
		href: '#news-analysis',
		title: 'News Analysis',
		description: 'What it means for cash transfers',
		count: 11,
		people: people.slice(1),
	},
	{ href: '#resources', title: 'Resources', description: 'Guides, data and downloads', count: 8, people: people.slice(2) },
].map((item) => ({ ...item, countLabel: `${item.count} articles` }));

const withActive = (activeHref: string) => items.map((item) => ({ ...item, active: item.href === activeHref }));

const meta = {
	title: 'Navigation/TileNav',
	component: TileNav,
	tags: ['autodocs'],
	args: { label: 'Article type', items: withActive('#all') },
	// The page column the row bleeds out of
	decorators: [
		(Story) => (
			<div className="w-site-width max-w-content mx-auto py-6">
				<Story />
			</div>
		),
	],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'Links between up to five views of a list, each with a description, the people behind it and a count. A grid of tiles on desktop, a sideways scrolling row of tiles on tablets and of compact pills on phones, where it bleeds into the page gutters. Place it in the page column.',
			},
		},
	},
} satisfies Meta<typeof TileNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LastActive: Story = {
	args: { items: withActive('#resources') },
};

export const TitlesOnly: Story = {
	args: { items: withActive('#perspectives').map(({ href, title, active }) => ({ href, title, active })) },
};
