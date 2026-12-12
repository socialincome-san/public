import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SDG_GOALS, SdgBadge } from './sdg-badge';

const meta = {
	title: 'Data Display/SdgBadge',
	component: SdgBadge,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A Sustainable Development Goal as a round badge with its number, in the official color of the goal. The number is white or dark, whichever reads at 4.5:1 on that color. With a `label` it is announced as an image, with an `href` it is a link, and `current` marks the goal of the open page in a row of links. `outline` shows a goal as a ring only, e.g. one that is not reached yet.',
			},
		},
	},
	args: {
		goal: 1,
		size: 'md',
		label: 'Goal 1: No Poverty',
	},
	argTypes: {
		goal: { control: 'select', options: SDG_GOALS },
		size: { control: 'select', options: ['sm', 'md', 'lg', 'xl'] },
		variant: { control: 'inline-radio', options: ['solid', 'outline'] },
	},
} satisfies Meta<typeof SdgBadge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllGoals: Story = {
	render: () => (
		<div className="flex flex-wrap gap-2">
			{SDG_GOALS.map((goal) => (
				<SdgBadge key={goal} goal={goal} label={`Goal ${goal}`} />
			))}
		</div>
	),
};

export const Sizes: Story = {
	render: () => (
		<div className="flex items-center gap-3">
			<SdgBadge goal={2} size="sm" label="Goal 2" />
			<SdgBadge goal={2} size="md" label="Goal 2" />
			<SdgBadge goal={2} size="lg" label="Goal 2" />
			<SdgBadge goal={2} size="xl" label="Goal 2" />
			<div className="size-40">
				<SdgBadge goal={2} size="fill" label="Goal 2" />
			</div>
		</div>
	),
};

export const Outline: Story = {
	render: () => (
		<div className="bg-foreground text-primary-foreground flex flex-wrap gap-2 rounded-3xl p-6 scheme-dark">
			{SDG_GOALS.map((goal) => (
				<SdgBadge key={goal} goal={goal} size="lg" variant="outline" label={`Goal ${goal}`} />
			))}
		</div>
	),
};

export const Links: Story = {
	render: () => (
		<nav aria-label="Goals" className="flex flex-wrap gap-2">
			{SDG_GOALS.map((goal) => (
				<SdgBadge key={goal} goal={goal} href={`#goal-${goal}`} label={`Goal ${goal}`} current={goal === 5} />
			))}
		</nav>
	),
};
