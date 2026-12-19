import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import NextImage from 'next/image';
import { Card } from '../../data-display/card/card';
import { SdgBadge } from '../../data-display/sdg-badge/sdg-badge';
import { PersonNav } from '../../navigation/person-nav/person-nav';
import { SpotlightHero } from './spotlight-hero';

const getImage = (goal: number) => ({ src: `/assets/storybook/sdg/sdg-${String(goal).padStart(2, '0')}.webp` });

const meta = {
	title: 'Layout/SpotlightHero',
	component: SpotlightHero,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'A dark hero that puts one subject in the spotlight, in the frame of the landing page hero: an eyebrow, the title and a description with an optional visual such as a logo in front, a few numbers, a call to action with external links, a large visual and a footer such as `PersonNav`. `PersonHero` is this hero for a person. Every part but the title and the visual is optional.',
			},
		},
	},
	args: {
		eyebrow: { label: 'Sustainable Development Goal 1' },
		title: 'No Poverty',
		description: 'End poverty in all its forms everywhere',
		stats: [
			{ value: '8', label: 'focus areas', description: 'The people and causes the programs are built around' },
			{ value: '7', label: 'programs' },
			{ value: '54', label: 'recipients', description: 'People who receive a monthly income in these programs' },
		],
		action: { label: 'See the programs', href: '#programs' },
		links: [{ label: 'Goal 1 at the United Nations', href: 'https://sdgs.un.org/goals/goal1' }],
		externalLinkLabel: '(opens in a new tab)',
		visual: (
			<div className="mx-auto max-w-sm">
				<SdgBadge goal={1} size="fill" image={{ ...getImage(1), sizes: '24rem' }} label="Goal 1: No Poverty" />
			</div>
		),
		footer: (
			<PersonNav
				label="Sustainable Development Goals"
				previous={{
					label: 'Previous',
					name: 'Partnerships for the Goals',
					shortName: 'Goal 17',
					href: '#previous',
					visual: <SdgBadge goal={17} image={getImage(17)} />,
				}}
				next={{
					label: 'Next',
					name: 'Zero Hunger',
					shortName: 'Goal 2',
					href: '#next',
					visual: <SdgBadge goal={2} image={getImage(2)} />,
				}}
				all={{ label: 'All goals', count: 17, href: '#all' }}
			/>
		),
	},
} satisfies Meta<typeof SpotlightHero>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithStatus: Story = {
	args: {
		eyebrow: { label: 'Active campaign', status: 'active' },
	},
};

export const WithTitleVisual: Story = {
	args: {
		eyebrow: { label: 'Certification' },
		title: 'Zewo',
		description: 'Swiss seal of approval for charities',
		titleVisual: (
			<div className="w-20 lg:w-24">
				<Card padding="sm" elevation="raised">
					<NextImage
						src="/assets/storybook/zewo.svg"
						alt="Zewo logo"
						width={96}
						height={96}
						className="aspect-square w-full object-contain"
					/>
				</Card>
			</div>
		),
	},
};

export const TitleAndVisualOnly: Story = {
	args: {
		eyebrow: undefined,
		description: undefined,
		stats: [],
		action: undefined,
		links: [],
		footer: undefined,
		visual: (
			<div className="mx-auto w-1/2">
				<SdgBadge goal={13} size="fill" label="Goal 13: Climate Action" />
			</div>
		),
		title: 'Climate Action',
	},
};
