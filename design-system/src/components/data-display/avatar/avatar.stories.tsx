import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Avatar, AvatarFallback, AvatarImage } from './avatar';

const meta = {
	title: 'Data Display/Avatar',
	tags: ['autodocs'],
	component: Avatar,
	parameters: {
		docs: {
			description: {
				component:
					'A reusable avatar component for displaying user profile images. With `fit="contain"` it shows a logo whole on a light disc instead of filling the circle, and `shape="square"` keeps its corners.',
			},
		},
		design: {
			type: 'figma',
			url: 'https://www.figma.com/design/IDEMMGr7QkVOY4Ksbgbc57/Social-Income---shadcn-UI-Kit?node-id=23-988&p=f&t=zjQYKr57x1DPvxtF-0',
		},
	},
} satisfies Meta<typeof Avatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	render: (args) => (
		<Avatar {...args}>
			<AvatarFallback>AB</AvatarFallback>
		</Avatar>
	),
};

export const WithImage: Story = {
	render: (args) => (
		<Avatar {...args}>
			<AvatarImage src="/assets/storybook/placeholder-portrait.svg" alt="Aminata Kamara" />
			<AvatarFallback>AK</AvatarFallback>
		</Avatar>
	),
};

export const Logo: Story = {
	args: { fit: 'contain' },
	render: (args) => (
		<Avatar {...args}>
			<AvatarImage src="/assets/storybook/zewo.svg" alt="ZEWO" />
			<AvatarFallback>Z</AvatarFallback>
		</Avatar>
	),
};

export const SquareLogo: Story = {
	args: { fit: 'contain', shape: 'square', size: 'lg' },
	render: (args) => (
		<div className="flex items-center gap-3">
			<Avatar {...args}>
				<AvatarImage src="/assets/storybook/zewo.svg" alt="ZEWO" />
				<AvatarFallback>Z</AvatarFallback>
			</Avatar>
			<Avatar {...args}>
				<AvatarFallback>Z</AvatarFallback>
			</Avatar>
		</div>
	),
};

export const MutedFallback: Story = {
	render: (args) => (
		<Avatar {...args}>
			<AvatarFallback tone="muted">AB</AvatarFallback>
		</Avatar>
	),
};

export const Sizes: Story = {
	render: () => (
		<div className="flex items-center gap-3">
			{(['xs', 'sm', 'default', 'lg', 'xl'] as const).map((size) => (
				<Avatar key={size} size={size}>
					<AvatarFallback>AB</AvatarFallback>
				</Avatar>
			))}
		</div>
	),
};
