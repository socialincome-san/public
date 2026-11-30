import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TextLink } from './text-link';

const meta = {
	title: 'Actions/TextLink',
	component: TextLink,
	tags: ['autodocs'],
	args: {
		href: '#',
		children: 'unconditional basic income',
	},
	parameters: {
		docs: {
			description: {
				component:
					'A link inside running text, such as an article or a caption. It takes the font size of the text around it.',
			},
		},
	},
	decorators: [
		(Story) => (
			<p className="text-foreground max-w-md text-base">
				Social Income pays an <Story /> to people living in poverty.
			</p>
		),
	],
} satisfies Meta<typeof TextLink>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Strong: Story = {
	args: { variant: 'strong' },
};

export const Inherit: Story = {
	args: { variant: 'inherit' },
	decorators: [
		(Story) => (
			<span className="text-muted-foreground">
				<Story />
			</span>
		),
	],
};

export const Plain: Story = {
	args: { variant: 'plain' },
};

export const NewTab: Story = {
	args: { target: '_blank', rel: 'noopener noreferrer' },
};

export const WithoutTarget: Story = {
	args: { href: undefined },
};
