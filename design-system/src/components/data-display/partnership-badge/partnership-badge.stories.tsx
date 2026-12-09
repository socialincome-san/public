import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { PartnershipBadge } from './partnership-badge';

const meta = {
	title: 'Data Display/PartnershipBadge',
	component: PartnershipBadge,
	tags: ['autodocs'],
	args: {
		name: 'Example Partner',
		href: 'https://example.com',
		logoSrc: 'https://placehold.co/32x32',
		logoAlt: 'Example Partner icon',
	},
} satisfies Meta<typeof PartnershipBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutLogo: Story = {
	args: {
		logoSrc: undefined,
		logoAlt: undefined,
	},
};

export const Abbreviation: Story = {
	args: {
		name: 'ETH',
		title: 'ETH Zurich',
		logoAlt: undefined,
		externalLinkLabel: '(opens in a new tab)',
	},
};

export const WithCount: Story = {
	args: {
		href: undefined,
		count: 3,
		countLabel: '3 volunteers',
	},
};

export const WithoutLink: Story = {
	args: {
		href: undefined,
	},
};
