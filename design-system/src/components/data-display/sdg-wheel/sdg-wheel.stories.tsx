import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SDG_GOALS } from '../sdg-badge/sdg-badge';
import { SdgWheel } from './sdg-wheel';

const reached = new Set([1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 16]);
const items = SDG_GOALS.map((goal) => ({
	goal,
	label: `Goal ${goal}`,
	href: `#goal-${goal}`,
	active: reached.has(goal),
}));

const meta = {
	title: 'Data Display/SdgWheel',
	component: SdgWheel,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'The Sustainable Development Goals as a ring of linked badges around a number. Active goals are filled with their color, the others are a ring of it. Made for dark surfaces. It scales with its width; the badges appear one after another, unless the user prefers reduced motion.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="bg-foreground text-primary-foreground w-[36rem] max-w-full rounded-3xl p-6 scheme-dark">
				<Story />
			</div>
		),
	],
	args: {
		items,
		value: '13',
		caption: 'of 17 goals',
		legend: { active: 'Our focus areas contribute', inactive: 'Not yet' },
	},
} satisfies Meta<typeof SdgWheel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllActive: Story = {
	args: {
		items: items.map((item) => ({ ...item, active: true })),
		value: '17',
		caption: 'of 17 goals',
	},
};

export const Small: Story = {
	decorators: [
		(Story) => (
			<div className="w-72">
				<Story />
			</div>
		),
	],
};
