import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { VideoControlButton } from './video-control-button';

const meta = {
	title: 'Actions/VideoControlButton',
	component: VideoControlButton,
	tags: ['autodocs'],
	args: {
		'aria-label': 'Play video',
		children: '▶',
	},
	// It sits on a playing video
	decorators: [
		(Story) => (
			<div className="rounded-xl bg-black p-8">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof VideoControlButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithLabel: Story = {
	args: {
		'aria-label': undefined,
		size: 'label',
		children: '▶ Play with sound',
	},
};
