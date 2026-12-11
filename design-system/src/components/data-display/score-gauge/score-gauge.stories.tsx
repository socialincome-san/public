import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ScoreGauge } from './score-gauge';

const meta = {
	title: 'Data Display/Score Gauge',
	component: ScoreGauge,
	tags: ['autodocs'],
	args: {
		value: 4,
		max: 4,
		label: 'Country readiness',
		description: '4 of 4 conditions met',
	},
	parameters: {
		docs: {
			description: {
				component:
					'A half ring with one segment per point of a small score, such as how many conditions a country meets. For a quick score next to a title; Status Meter is the inline form for lists.',
			},
		},
	},
} satisfies Meta<typeof ScoreGauge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Full: Story = {};

export const Partial: Story = {
	args: { value: 3, description: '3 of 4 conditions met' },
};

export const Empty: Story = {
	args: { value: 0, description: '0 of 4 conditions met' },
};

export const FiveSegments: Story = {
	args: { value: 2, max: 5, label: 'Steps done', description: '2 of 5 steps done' },
};
