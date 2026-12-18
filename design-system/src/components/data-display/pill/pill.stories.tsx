import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Pill } from './pill';

const meta = {
	title: 'Data Display/Pill',
	component: Pill,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'A compact pill with a round image, a title and one line of detail. The image is a portrait (cropped to the circle, initials without a photo) or a logo (fitted inside the circle, a building without one). `PersonPill` builds on it for people. Links somewhere when it has an `href`. Long titles are cut off, or wrap with `wrap`.',
			},
		},
	},
	args: {
		title: 'University of Zurich',
		media: { kind: 'logo', src: '/assets/storybook/zewo.svg' },
		subline: '10 volunteers',
		href: '#',
	},
} satisfies Meta<typeof Pill>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Logo: Story = {};

export const LogoWithoutImage: Story = {
	args: {
		media: { kind: 'logo' },
	},
};

export const Portrait: Story = {
	args: {
		title: 'Aminata Kamara',
		media: { kind: 'portrait', src: '/assets/storybook/placeholder-portrait.svg', initials: 'AK' },
		subline: 'Sierra Leone',
	},
};

export const LongTitle: Story = {
	args: {
		title: 'University of Applied Sciences and Arts Northwestern Switzerland',
		subline: '3 volunteers',
	},
	decorators: [
		(Story) => (
			<div className="w-64">
				<Story />
			</div>
		),
	],
};

export const Wrapping: Story = {
	args: {
		title: 'University of Applied Sciences and Arts Northwestern Switzerland',
		subline: '3 volunteers',
		wrap: true,
	},
	decorators: [
		(Story) => (
			<div className="w-64">
				<Story />
			</div>
		),
	],
};

export const WithoutLink: Story = {
	args: {
		href: undefined,
	},
};
