import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SdgBadge } from '../../data-display/sdg-badge/sdg-badge';
import { PersonNav } from './person-nav';

const meta = {
	title: 'Navigation/PersonNav',
	component: PersonNav,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'Steps through a list of people on a dark surface: the previous person, a link to all of them, the next person. On phones only the arrows, labels and short names remain. Items that are no people pass a `visual` instead of a portrait.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="bg-foreground rounded-3xl p-6">
				<Story />
			</div>
		),
	],
	args: {
		label: 'Volunteers',
		previous: {
			label: 'Previous',
			name: 'Aminata Kamara',
			shortName: 'Aminata',
			href: '#previous',
			imageSrc: '/assets/storybook/placeholder-portrait.svg',
		},
		next: { label: 'Next', name: 'Mohamed Sesay', shortName: 'Mohamed', href: '#next' },
		all: { label: 'See all', count: 58, href: '#all' },
	},
} satisfies Meta<typeof PersonNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LongNames: Story = {
	args: {
		previous: {
			label: 'Previous',
			name: 'Maximiliana Alexandrina von Hohenzollern-Sigmaringen',
			shortName: 'Maximiliana',
			href: '#previous',
		},
		next: { label: 'Next', name: 'Kwame Gyabaa-Yeboah Agyemang', shortName: 'Kwame', href: '#next' },
	},
};

export const WithVisuals: Story = {
	args: {
		label: 'Sustainable Development Goals',
		previous: {
			label: 'Previous',
			name: 'Partnerships for the Goals',
			shortName: 'Goal 17',
			href: '#previous',
			visual: <SdgBadge goal={17} />,
		},
		next: { label: 'Next', name: 'Zero Hunger', shortName: 'Goal 2', href: '#next', visual: <SdgBadge goal={2} /> },
		all: { label: 'All goals', count: 17, href: '#all' },
	},
};
