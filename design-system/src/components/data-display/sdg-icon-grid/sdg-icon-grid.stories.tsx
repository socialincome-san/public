import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SDG_GOALS } from '../sdg-badge/sdg-badge';
import { SdgIconGrid } from './sdg-icon-grid';

const linked = new Set([1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 16]);
const getImageSrc = (goal: number) => `/assets/storybook/sdg/sdg-${String(goal).padStart(2, '0')}.webp`;
const allItems = SDG_GOALS.map((goal) => ({
	goal,
	label: `Goal ${goal}`,
	href: `#goal-${goal}`,
	imageSrc: getImageSrc(goal),
}));
const items = allItems.map((item) => (linked.has(item.goal) ? item : { ...item, href: undefined }));

const meta = {
	title: 'Data Display/SdgIconGrid',
	component: SdgIconGrid,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'The official icons of Sustainable Development Goals as a grid of rounded tiles, about twice as wide as high, like the poster of all 17 goals. A tile with a link leads to its goal; one without is greyed out, e.g. a goal no work is linked to yet. The last row is centered. Made for dark surfaces. It scales with its width; the tiles rise in one after another, unless the user prefers reduced motion.',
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
	args: { items },
} satisfies Meta<typeof SdgIconGrid>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllLinked: Story = {
	args: { items: allItems },
};

export const Few: Story = {
	args: { items: allItems.slice(0, 4) },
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
