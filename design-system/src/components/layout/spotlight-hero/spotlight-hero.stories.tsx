import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { PersonCircles } from '../../data-display/person-circles/person-circles';
import { SdgBadge } from '../../data-display/sdg-badge/sdg-badge';
import { PersonNav } from '../../navigation/person-nav/person-nav';
import { SpotlightHero } from './spotlight-hero';

const focus = (label: string) => ({ label, href: `#${label.toLowerCase().replaceAll(' ', '-')}` });

const meta = {
	title: 'Layout/SpotlightHero',
	component: SpotlightHero,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'A dark hero that puts one subject in the spotlight, in the frame of the landing page hero: an eyebrow, the title and a description, a few numbers, a call to action with external links, a large visual and a footer such as `PersonNav`. `PersonHero` is this hero for a person. Every part but the title and the visual is optional.',
			},
		},
	},
	args: {
		eyebrow: { label: 'Sustainable Development Goal 1' },
		title: 'No Poverty',
		description: 'End poverty in all its forms everywhere',
		stats: [
			{ value: '8', label: 'focus areas' },
			{ value: '7', label: 'programs' },
			{ value: '54', label: 'recipients', description: 'People who receive a monthly income in these programs' },
		],
		action: { label: 'See the programs', href: '#programs' },
		links: [{ label: 'Goal 1 at the United Nations', href: 'https://sdgs.un.org/goals/goal1' }],
		externalLinkLabel: '(opens in a new tab)',
		visual: (
			<PersonCircles
				center={<SdgBadge goal={1} size="fill" label="Goal 1: No Poverty" />}
				activeCircles={['Poverty', 'Gender Based Violence'].map(focus)}
				interestedCircles={['Widows', 'Skills Trainees', 'Artisans'].map(focus)}
				legend={{ active: 'With programs', interested: 'No program yet' }}
				more={{ href: '#focuses', getLabel: (count: number) => `${count} more focus areas` }}
			/>
		),
		footer: (
			<PersonNav
				label="Sustainable Development Goals"
				previous={{
					label: 'Previous',
					name: 'Partnerships for the Goals',
					shortName: 'Goal 17',
					href: '#previous',
					visual: <SdgBadge goal={17} />,
				}}
				next={{ label: 'Next', name: 'Zero Hunger', shortName: 'Goal 2', href: '#next', visual: <SdgBadge goal={2} /> }}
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
