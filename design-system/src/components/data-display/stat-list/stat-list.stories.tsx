import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { StatList, StatListRow } from './stat-list';

const meta = {
	title: 'Data Display/StatList',
	component: StatList,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component: 'Labelled values below each other, one per row. A marker links a row to a chart segment.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="w-96">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof StatList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		children: (
			<>
				<StatListRow label="Remaining costs" value="CHF 2’000" />
				<StatListRow label="Paid out 2026" value="CHF 5’000" />
			</>
		),
	},
};

export const WithMarkers: Story = {
	args: {
		children: (
			<>
				<StatListRow marker={1} label="From campaigns" value="CHF 5’145" />
				<StatListRow marker={2} label="Top-ups" value="CHF 1’000" />
				<StatListRow marker={3} label="Paid out of reserves" value="CHF 210" />
			</>
		),
	},
};
