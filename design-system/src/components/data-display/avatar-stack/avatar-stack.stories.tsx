import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Crown } from 'lucide-react';
import { AvatarStack } from './avatar-stack';

const portrait = '/assets/storybook/placeholder-portrait.svg';

const meta = {
	title: 'Data Display/AvatarStack',
	component: AvatarStack,
	tags: ['autodocs'],
	args: {
		people: [
			{ name: 'Aminata Kamara', imageSrc: portrait },
			{ name: 'Lukas Meier' },
			{ name: 'Sara Rossi', imageSrc: portrait },
			{ name: 'Nando Schär' },
		],
	},
	parameters: {
		docs: {
			description: {
				component:
					'Overlapping faces for a group of people. Decorative by default: name the people in text next to it. Where no names stand next to it, `interactive` makes it a list of named faces whose links take keyboard focus. People without a photo show their initials. `moreCount` adds a last circle for the people not shown, e.g. "+8". With `showNamesOnHover` a face lifts under the pointer and shows the name, after the person\'s `nameIcon` if there is one.',
			},
		},
	},
} satisfies Meta<typeof AvatarStack>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ExtraSmall: Story = {
	args: { size: 'xs' },
};

export const ExtraLarge: Story = {
	args: { size: 'xl' },
};

export const WithMore: Story = {
	args: { moreCount: 8, moreLabel: 'Show all 12 people' },
};

export const WithoutRing: Story = {
	args: { ring: 'none' },
};

export const NamesOnHover: Story = {
	args: {
		showNamesOnHover: true,
		people: [
			{ name: 'Aminata Kamara', imageSrc: portrait, nameIcon: <Crown aria-hidden /> },
			{ name: 'Lukas Meier' },
			{ name: 'Sara Rossi', imageSrc: portrait },
		],
	},
};

export const Interactive: Story = {
	args: {
		interactive: true,
		showNamesOnHover: true,
		people: [
			{ name: 'Aminata Kamara', imageSrc: portrait, href: '#' },
			{ name: 'Lukas Meier', href: '#' },
			{ name: 'Sara Rossi', imageSrc: portrait },
		],
	},
};

export const OnForeground: Story = {
	args: { ring: 'foreground' },
	decorators: [
		(Story) => (
			<div className="bg-foreground rounded-3xl p-5 scheme-dark">
				<Story />
			</div>
		),
	],
};
