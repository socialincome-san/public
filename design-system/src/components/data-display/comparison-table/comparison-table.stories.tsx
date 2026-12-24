import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CountryFlag } from '../country-flag/country-flag';
import { ComparisonTable, ComparisonTableAddButton } from './comparison-table';

const noop = () => undefined;

const sierraLeone = {
	key: 'SL',
	icon: <CountryFlag country="SL" size="md" decorative />,
	title: 'Sierra Leone',
	values: { population: '8,819,794', growth: '2.04%', poverty: '41.5%', life: '62 years' },
};

const switzerland = {
	key: 'CH',
	icon: <CountryFlag country="CH" size="md" decorative />,
	title: 'Switzerland',
	values: { population: '9,092,436', growth: '0.96%', poverty: '0.1%', life: '84 years' },
	remove: { label: 'Remove Switzerland', onClick: noop },
	change: { label: 'Change comparison country (Switzerland)', onClick: noop },
};

const saintVincent = {
	key: 'VC',
	icon: <CountryFlag country="VC" size="md" decorative />,
	title: 'Saint Vincent and the Grenadines',
	values: { population: '100,616', growth: '-0.7%', poverty: 'No data', life: '71 years' },
	remove: { label: 'Remove Saint Vincent and the Grenadines', onClick: noop },
	change: { label: 'Change comparison country (Saint Vincent and the Grenadines)', onClick: noop },
};

const addButton = <ComparisonTableAddButton>Add a country</ComparisonTableAddButton>;

const meta = {
	title: 'Data Display/ComparisonTable',
	component: ComparisonTable,
	tags: ['autodocs'],
	args: {
		caption: 'Key statistics',
		rows: [
			{ key: 'population', label: 'Population' },
			{ key: 'growth', label: 'Population growth' },
			{ key: 'poverty', label: 'Poverty level' },
			{ key: 'life', label: 'Life expectancy' },
		],
		baseColumn: sierraLeone,
		comparedColumns: [switzerland],
		addSlot: addButton,
		mobileAddSlot: addButton,
		mobileHint: 'Tap a country name to change the comparison.',
	},
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'Compares a fixed first column with others on the same rows. Large screens add and remove columns, small screens show one compared column and change it through its title.',
			},
		},
	},
} satisfies Meta<typeof ComparisonTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NothingCompared: Story = {
	args: { comparedColumns: [], mobileHint: undefined },
};

export const Full: Story = {
	args: {
		comparedColumns: [saintVincent, switzerland],
		addSlot: undefined,
		hint: '3 of 3 countries. Remove one to add another.',
	},
};

export const Loading: Story = {
	args: { comparedColumns: [{ ...switzerland, values: undefined }] },
};
