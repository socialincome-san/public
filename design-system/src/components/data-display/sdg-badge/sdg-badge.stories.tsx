import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SDG_GOALS, SdgBadge } from './sdg-badge';

const getImage = (goal: number) => ({ src: `/assets/storybook/sdg/sdg-${String(goal).padStart(2, '0')}.webp` });

const meta = {
	title: 'Data Display/SdgBadge',
	component: SdgBadge,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A Sustainable Development Goal as a square badge with rounded corners and its number, in the official color of the goal, like the official icons and unlike the circles of Social Income. The number is white or dark, whichever reads at 4.5:1 on that color. With a `label` it is announced as an image, with an `href` it is a link, and `current` marks the goal of the open page in a row of links. `tooltip` shows the label on hover, focus and tap, and `surface` adapts the focus outline, ring and tooltip to dark surfaces. With an `image`, the goal’s official icon takes the number’s place.',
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

export const Links: Story = {
	render: () => (
		<nav aria-label="Goals" className="flex flex-wrap gap-2">
			{SDG_GOALS.map((goal) => (
				<SdgBadge key={goal} goal={goal} href={`#goal-${goal}`} label={`Goal ${goal}`} current={goal === 5} />
			))}
		</nav>
	),
};

export const WithTooltips: Story = {
	render: () => (
		<div className="flex flex-wrap gap-1 pt-12">
			{([1, 8, 12] as const).map((goal) => (
				<SdgBadge key={goal} goal={goal} size="sm" label={`Goal ${goal}`} tooltip />
			))}
		</div>
	),
};

export const OnDarkSurface: Story = {
	render: () => (
		<div className="bg-foreground text-primary-foreground flex flex-wrap gap-3 rounded-3xl p-6 scheme-dark">
			{([1, 2, 3] as const).map((goal) => (
				<SdgBadge
					key={goal}
					goal={goal}
					size="xl"
					surface="dark"
					image={getImage(goal)}
					href={`#goal-${goal}`}
					label={`Goal ${goal}`}
					current={goal === 2}
				/>
			))}
		</div>
	),
};

export const Icons: Story = {
	render: () => (
		<div className="flex items-center gap-3">
			<SdgBadge goal={2} size="sm" image={getImage(2)} label="Goal 2" />
			<SdgBadge goal={2} size="md" image={getImage(2)} label="Goal 2" />
			<SdgBadge goal={2} size="lg" image={getImage(2)} label="Goal 2" />
			<SdgBadge goal={2} size="xl" image={getImage(2)} label="Goal 2" />
			<div className="size-40">
				<SdgBadge goal={2} size="fill" image={{ ...getImage(2), sizes: '160px' }} label="Goal 2" />
			</div>
		</div>
	),
};

export const IconLinks: Story = {
	render: () => (
		<nav aria-label="Goals" className="flex flex-wrap gap-3">
			{SDG_GOALS.map((goal) => (
				<SdgBadge
					key={goal}
					goal={goal}
					size="xl"
					image={getImage(goal)}
					href={`#goal-${goal}`}
					label={`Goal ${goal}`}
					current={goal === 5}
				/>
			))}
		</nav>
	),
};
