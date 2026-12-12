import type { Decorator, Meta, StoryObj } from '@storybook/nextjs-vite';
import { SdgCard } from './sdg-card';

const getImageSrc = (goal: number) => `/assets/storybook/sdg/sdg-${String(goal).padStart(2, '0')}.webp`;

const narrow: Decorator = (Story) => (
	<div className="max-w-sm">
		<Story />
	</div>
);

const meta = {
	title: 'Data Display/SdgCard',
	component: SdgCard,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A linked card for one of the 17 Sustainable Development Goals: its official icon (or its numbered badge without one), short name and wording, and a line such as how much work is linked to it.',
			},
		},
	},
	args: {
		goal: 1,
		imageSrc: getImageSrc(1),
		title: 'No Poverty',
		description: 'End poverty in all its forms everywhere',
		href: '#goal-1',
		meta: '8 focus areas · 7 programs',
	},
} satisfies Meta<typeof SdgCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = { decorators: [narrow] };

export const LongWording: Story = {
	decorators: [narrow],
	args: {
		goal: 16,
		imageSrc: getImageSrc(16),
		title: 'Peace, Justice and Strong Institutions',
		description:
			'Promote peaceful and inclusive societies for sustainable development, provide access to justice for all and build effective, accountable and inclusive institutions at all levels',
		href: '#goal-16',
		meta: '1 focus area · 1 program',
	},
};

export const WithoutMeta: Story = {
	decorators: [narrow],
	args: {
		goal: 7,
		imageSrc: getImageSrc(7),
		title: 'Affordable and Clean Energy',
		description: 'Ensure access to affordable, reliable, sustainable and modern energy for all',
		href: '#goal-7',
		meta: undefined,
	},
};

export const WithoutIcon: Story = {
	decorators: [narrow],
	args: { imageSrc: undefined },
};

export const Grid: Story = {
	decorators: [
		(Story) => (
			<div className="max-w-5xl">
				<Story />
			</div>
		),
	],
	render: () => (
		<ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
			<li>
				<SdgCard goal={2} imageSrc={getImageSrc(2)} title="Zero Hunger" href="#goal-2" meta="2 focus areas" />
			</li>
			<li>
				<SdgCard
					goal={5}
					imageSrc={getImageSrc(5)}
					title="Gender Equality"
					href="#goal-5"
					meta="3 focus areas · 1 program"
				/>
			</li>
			<li>
				<SdgCard goal={14} imageSrc={getImageSrc(14)} title="Life Below Water" href="#goal-14" meta="1 focus area" />
			</li>
		</ul>
	),
};
