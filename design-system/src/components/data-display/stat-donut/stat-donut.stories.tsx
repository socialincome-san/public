import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { StatList, StatListRow } from '../stat-list/stat-list';
import { StatDonut } from './stat-donut';

const meta = {
	title: 'Data Display/StatDonut',
	component: StatDonut,
	tags: ['autodocs'],
	args: {
		title: 'Program Funding',
		total: { label: 'CHF', value: '6’355' },
		segments: [
			{ label: 'From campaigns', value: 'CHF 5’145', amount: 5145 },
			{ label: 'Top-ups', value: 'CHF 1’210', amount: 1210 },
		],
	},
	parameters: {
		docs: {
			description: {
				component:
					'A total split into up to five parts: a donut with the total in its centre and one row per part. Content below the rows goes in as children.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="w-[32rem]">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof StatDonut>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ThreeSegments: Story = {
	args: {
		segments: [
			{ label: 'From campaigns', value: 'CHF 4’145', amount: 4145 },
			{ label: 'Top-ups', value: 'CHF 1’000', amount: 1000 },
			{ label: 'Paid out of reserves', value: 'CHF 1’210', amount: 1210 },
		],
	},
};

export const WithChildren: Story = {
	args: {
		children: (
			<StatList>
				<StatListRow label="Available credits" value="CHF 1’205" />
			</StatList>
		),
	},
};

export const Empty: Story = {
	args: {
		total: { label: 'CHF', value: '0' },
		segments: [
			{ label: 'From campaigns', value: 'CHF 0', amount: 0 },
			{ label: 'Top-ups', value: 'CHF 0', amount: 0 },
		],
	},
};
