import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CardGrid, CardGridItem } from '../../layout/card-grid/card-grid';
import { OrganizationCard } from './organization-card';

const portrait = '/assets/storybook/placeholder-portrait.svg';
const mark = '/assets/storybook/zewo.svg';

const meta = {
	title: 'Data Display/Organization Card',
	component: OrganizationCard,
	tags: ['autodocs'],
	args: {
		title: 'University of Zurich',
		logoSrc: mark,
		country: { code: 'CH', name: 'Switzerland' },
		people: [
			{ name: 'Aminata Kamara', imageSrc: portrait, href: '#' },
			{ name: 'Lukas Meier', href: '#' },
			{ name: 'Sara Rossi', imageSrc: portrait },
		],
		peopleLabel: '3 volunteers',
	},
	parameters: {
		docs: {
			description: {
				component:
					'A small card for an organization such as a university: its mark, its name, its country and the faces of the people who belong to it. With `href` the whole card links to the page of the organization; the faces are a list of named people, can link to profiles, take keyboard focus and show the names on hover and focus. Made for a `CardGrid` with four columns.',
			},
		},
	},
} satisfies Meta<typeof OrganizationCard>;

export default meta;

type Story = StoryObj<typeof meta>;

// About the width of a card in a grid of four columns
const singleCard: Story['decorators'] = [
	(Story) => (
		<div className="w-72">
			<Story />
		</div>
	),
];

export const Default: Story = { decorators: singleCard };

export const Linked: Story = {
	decorators: singleCard,
	args: { href: '#' },
};

export const WithoutLogo: Story = {
	decorators: singleCard,
	args: { logoSrc: undefined },
};

export const LongName: Story = {
	decorators: singleCard,
	args: {
		title: 'University of Applied Sciences and Arts Northwestern Switzerland',
		people: [{ name: 'Nando Schär' }],
		peopleLabel: '1 volunteer',
	},
};

export const ManyPeople: Story = {
	decorators: singleCard,
	args: {
		people: ['Aminata Kamara', 'Lukas Meier', 'Sara Rossi', 'Nando Schär', 'Mia Keller', 'Jon Bell', 'Ama Owusu'].map(
			(name, index) => ({ name, imageSrc: index % 2 === 0 ? portrait : undefined }),
		),
		peopleLabel: '7 volunteers',
	},
};

export const NameOnly: Story = {
	decorators: singleCard,
	args: { logoSrc: undefined, country: undefined, people: undefined, peopleLabel: undefined },
};

// An organization present in several countries, e.g. a payment provider: flags in place of faces
const provider = {
	title: 'Orange Money',
	country: undefined,
	people: undefined,
	peopleLabel: undefined,
	href: '#',
};

export const SeveralCountries: Story = {
	decorators: singleCard,
	args: {
		...provider,
		countries: ['SL', 'LR', 'SN', 'ML', 'CI', 'CM', 'MG'].map((code) => ({ code, name: code })),
		countriesLabel: '7 countries',
	},
};

export const WithStatus: Story = {
	decorators: singleCard,
	args: {
		...provider,
		countries: ['SL', 'LR', 'SN', 'ML', 'CI', 'CM', 'MG'].map((code) => ({ code, name: code })),
		countriesLabel: '7 countries',
		status: 'Active',
	},
};

export const SingleCountryWithStatus: Story = {
	decorators: singleCard,
	args: {
		...provider,
		title: 'Telebirr',
		countries: [{ code: 'ET', name: 'Ethiopia' }],
		countriesLabel: 'Ethiopia',
		status: 'Active',
	},
};

export const InGrid: Story = {
	parameters: { layout: 'padded' },
	render: (args) => (
		<CardGrid emptyMessage="No organizations" columns="four">
			<CardGridItem>
				<OrganizationCard {...args} />
			</CardGridItem>
			<CardGridItem>
				<OrganizationCard
					{...args}
					title="University of Applied Sciences and Arts Northwestern Switzerland"
					people={[{ name: 'Nando Schär' }]}
					peopleLabel="1 volunteer"
				/>
			</CardGridItem>
			<CardGridItem>
				<OrganizationCard
					{...args}
					title="University of Ghana"
					logoSrc={undefined}
					country={{ code: 'GH', name: 'Ghana' }}
				/>
			</CardGridItem>
			<CardGridItem>
				<OrganizationCard {...args} title="ETH Zurich" />
			</CardGridItem>
			<CardGridItem>
				<OrganizationCard {...args} title="Fourah Bay College" country={{ code: 'SL', name: 'Sierra Leone' }} />
			</CardGridItem>
		</CardGrid>
	),
};
