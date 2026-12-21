import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TrendBars } from './trend-bars';

const WEEKLY_COMMITS = [
	12, 18, 9, 22, 31, 14, 8, 19, 27, 35, 21, 16, 11, 24, 38, 29, 17, 13, 6, 15, 26, 33, 41, 28, 19, 12, 9, 4, 14, 23, 36, 44,
	30, 22, 18, 25, 39, 47, 34, 20, 15, 27, 42, 52, 37, 26, 31, 45, 58, 40, 29, 34,
];

const meta = {
	title: 'Data Display/Trend Bars',
	component: TrendBars,
	tags: ['autodocs'],
	args: {
		values: WEEKLY_COMMITS,
		description: 'Commits per week in the last 12 months',
	},
	parameters: {
		docs: {
			description: {
				component:
					'How a number developed over time, one bar per value. The bars take the text color of their parent and fill its height, and fade towards the past. A summary for the eye: screen readers get the description.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="text-primary h-32 w-xl max-w-full">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof TrendBars>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithLabels: Story = {
	args: { startLabel: 'Dec 2025', endLabel: 'Dec 2026' },
};

export const FewValues: Story = {
	args: { values: [3, 0, 5, 2, 0, 0, 7, 4, 1, 6, 9, 5], description: 'New forks per month in the last 12 months' },
};

export const NoActivity: Story = {
	args: { values: Array.from({ length: 52 }, () => 0) },
};
