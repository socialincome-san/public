import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CopyButton } from './copy-button';

const meta = {
	title: 'Actions/CopyButton',
	component: CopyButton,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'Icon button that copies a text, e.g. an ID or an error message, and briefly shows a check mark, or a cross if it failed.',
			},
		},
	},
	args: {
		value: 'clx2w7k9a0000s6ab1c2d3e4f',
		label: 'Copy ID to clipboard',
		copiedLabel: 'ID copied',
		failedLabel: 'Could not copy ID',
	},
} satisfies Meta<typeof CopyButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
