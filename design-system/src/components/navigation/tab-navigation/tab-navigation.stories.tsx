import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { CountryFlag } from '../../data-display/country-flag/country-flag';
import { TabNavigation } from './tab-navigation';

const meta = {
	title: 'Navigation/TabNavigation',
	component: TabNavigation,
	tags: ['autodocs'],
	args: {
		links: [
			{ href: '/portal/management/recipients', label: 'Recipients', active: true },
			{ href: '/portal/management/candidates', label: 'Candidates', active: false },
			{ href: '/portal/management/local-partners', label: 'Local partners', active: false },
			{ href: '/portal/management/contributors', label: 'Contributors', active: false },
		],
	},
	parameters: {
		docs: {
			description: {
				component:
					'Links between sibling pages, highlighting the current one. `segmented` looks like `Tabs` but navigates, e.g. between the audience pages of "Get involved"; it keeps the scroll position. `chips` are outlined, take an icon and wrap around the center, for picking one of many.',
			},
		},
	},
} satisfies Meta<typeof TabNavigation>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Segmented: Story = {
	args: {
		variant: 'segmented',
		label: 'Ways to get involved',
		links: [
			{ href: '/get-involved/individuals', label: 'Individuals', active: true },
			{ href: '/get-involved/companies', label: 'Companies', active: false },
			{ href: '/get-involved/ngos', label: 'NGOs', active: false },
		],
	},
};

const chipCountries = [
	{ code: 'SL', name: 'Sierra Leone' },
	{ code: 'LR', name: 'Liberia' },
	{ code: 'BF', name: 'Burkina Faso' },
	{ code: 'CM', name: 'Cameroon' },
	{ code: 'CD', name: 'Democratic Republic of the Congo' },
	{ code: 'GN', name: 'Guinea' },
	{ code: 'MG', name: 'Madagascar' },
	{ code: 'SN', name: 'Senegal' },
];

export const Chips: Story = {
	args: {
		variant: 'chips',
		label: 'Countries',
		links: chipCountries.map(({ code, name }, index) => ({
			href: `?country=${code.toLowerCase()}`,
			label: name,
			active: index === 0,
			icon: <CountryFlag country={code} size="sm" decorative />,
		})),
	},
};
