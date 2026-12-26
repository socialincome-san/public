import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { LoadingOverlay } from './loading-overlay';

const meta = {
	title: 'Feedback/LoadingOverlay',
	component: LoadingOverlay,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'Dims its content and shows a spinner on top while `isLoading`, for example a form that loads or saves. The content stays mounted, so its state survives. Disable its controls as well: the overlay does not stop the keyboard.',
			},
		},
	},
	args: {
		isLoading: true,
		label: 'Loading',
		children: (
			<div className="flex flex-col gap-4 p-6">
				{Array.from({ length: 6 }, (_, index) => (
					<p key={index} className="text-sm">
						Line {index + 1} of the content
					</p>
				))}
			</div>
		),
	},
} satisfies Meta<typeof LoadingOverlay>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loading: Story = {};

export const Loaded: Story = {
	args: { isLoading: false },
};
