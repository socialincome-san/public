import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CardGrid, CardGridItem } from '../../layout/card-grid/card-grid';
import { LinkCard } from './link-card';

const meta = {
	title: 'Data Display/Link Card',
	component: LinkCard,
	tags: ['autodocs'],
	args: {
		title: 'Donate',
		description:
			'Give 1% of your income, monthly or once. 88% of every donation goes directly to people living in extreme poverty.',
		href: '#',
		imageSrc: '/assets/storybook/market-sierra-leone.jpg',
	},
	parameters: {
		docs: {
			description: {
				component:
					'A card that links to a page, with an optional image, a badge below the title, a description and a few short facts. Cards in a `CardGrid` stretch to the tallest card in their row. The `compact` size is a row with a thumbnail for lists of links, such as further reading; `people` puts faces in front of its description.',
			},
		},
	},
} satisfies Meta<typeof LinkCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithBadge: Story = {
	args: { badge: 'For companies', title: 'Start a cash program' },
};

export const WithDetails: Story = {
	args: {
		title: 'Frontend Engineer',
		badge: 'Technology Circle',
		description: 'Help us build the open-source platform that sends unconditional cash to people living in poverty.',
		details: ['4-8 hours a week', 'Open until Feb 28, 2027'],
		imageSrc: undefined,
	},
};

export const Illustration: Story = {
	args: {
		title: 'Individuals',
		description: 'Donate, fundraise or volunteer.',
		imageSrc: '/assets/storybook/illustration-bike.png',
		imageFit: 'contain',
	},
};

export const WithoutImage: Story = {
	args: { imageSrc: undefined },
};

export const TitleOnly: Story = {
	args: { imageSrc: undefined, description: undefined, title: 'Invite us for a talk' },
};

export const External: Story = {
	args: { external: true, title: 'Volunteer', imageSrc: undefined },
};

export const Compact: Story = {
	args: { size: 'compact', title: 'Two weeks in Freetown', description: 'Article by Sara Rossi' },
};

export const CompactWithPeople: Story = {
	args: {
		size: 'compact',
		title: 'Open source, open books',
		description: 'Sara and Nando',
		people: [{ name: 'Sara Rossi', imageSrc: '/assets/storybook/placeholder-portrait.svg' }, { name: 'Nando Schär' }],
	},
};

export const CompactWithoutImage: Story = {
	args: { size: 'compact', title: 'Open source, open books', description: 'Article by Nando Schär', imageSrc: undefined },
};

export const InGrid: Story = {
	render: (args) => (
		<CardGrid emptyMessage="No cards">
			<CardGridItem>
				<LinkCard {...args} badge="For individuals" />
			</CardGridItem>
			<CardGridItem>
				<LinkCard {...args} badge="For companies" title="Donate as a company" description={undefined} />
			</CardGridItem>
			<CardGridItem>
				<LinkCard {...args} badge="For NGOs" title="Become a local partner" imageSrc={undefined} />
			</CardGridItem>
		</CardGrid>
	),
};
