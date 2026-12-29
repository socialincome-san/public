import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Separator } from './separator';

const meta = {
	title: 'Data Display/Separator',
	component: Separator,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'A thin horizontal or vertical line. A horizontal separator can carry a label in its middle: a few words, or a short sentence with a link, which wraps where the space is narrow.',
			},
		},
	},
} satisfies Meta<typeof Separator>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Horizontal: Story = {
	render: () => (
		<div className="w-80">
			<Separator />
		</div>
	),
};

export const WithLabel: Story = {
	render: () => (
		<div className="w-80">
			<Separator label="Or choose your own amount" />
		</div>
	),
};

export const WithSentence: Story = {
	render: () => (
		<div className="w-80">
			<Separator
				label={
					<>
						From 30 commits, you can <a href="mailto:hello@example.org">request</a> your own profile page.
					</>
				}
			/>
		</div>
	),
};

export const Vertical: Story = {
	render: () => (
		<div className="flex h-8 items-center gap-3">
			<span>Left</span>
			<Separator orientation="vertical" />
			<span>Right</span>
		</div>
	),
};
