import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { StatusIndicator } from './status-indicator';

const meta = {
	title: 'Feedback/StatusIndicator',
	component: StatusIndicator,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'A status icon in the matching semantic color before a short status text: `positive` (check, confirm), `warning` (alert, warning), `critical` (triangle, destructive) and `neutral` (alert, muted). The icon is decorative, so the label must name the status. Forwards its ref, so it works as a tooltip trigger.',
			},
		},
	},
	args: { status: 'positive', label: 'Fully funded' },
} satisfies Meta<typeof StatusIndicator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Positive: Story = {};

export const Warning: Story = {
	args: { status: 'warning', label: 'Low credits' },
};

export const Critical: Story = {
	args: { status: 'critical', label: 'Not secured' },
};

export const Neutral: Story = {
	args: { status: 'neutral', label: 'Unknown' },
};
