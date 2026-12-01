import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SelectionFunnel } from './selection-funnel';

const meta = {
	title: 'Data Display/SelectionFunnel',
	component: SelectionFunnel,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'How 8 billion people narrow down to the people who receive Social Income, one step at a time. A dotted globe turns and unrolls into a flat map, which zooms in step by step: everyone, the people in extreme poverty, Sub-Saharan Africa, Sierra Leone, Liberia and Ghana, their communities, one pool of candidates and the random draw into programs. Below the map each step has a short title with its number, and why; the countries step ends its name and title with the round flags of `countries`. The tabs, the back and next buttons and the arrow keys move between steps; the map itself is decorative. It plays on its own until someone uses the controls, pauses while off screen or in a background tab, and loads its dots only when it comes close. With reduced motion it does not play and every step shows its end state. `appearance` switches between the dark card and a light one with dark text and dots; the map takes its colors from the same tokens as the text. The map is fixed to these seven stages and to Sierra Leone, Liberia and Ghana (`npm run generate:selection-funnel-dots` rebuilds its dots); it follows the first seven `steps`, and pointer or keyboard focus on the card holds the autoplay. Every label comes in as text, including `nextLabel`.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="bg-website-gradient px-4 py-24">
				<div className="max-w-content mx-auto">
					<Story />
				</div>
			</div>
		),
	],
	argTypes: {
		appearance: { control: 'select', options: ['dark', 'light'] },
		initialStep: { control: 'select', options: [0, 1, 2, 3, 4, 5, 6] },
		autoplay: { control: 'boolean' },
		reducedMotion: { control: 'boolean' },
	},
	// A new initial step or setting starts the card over
	render: (args) => <SelectionFunnel key={`${args.initialStep}-${args.autoplay}-${args.reducedMotion}`} {...args} />,
	args: {
		title: 'Why Not Give Everyone a Basic Income?',
		description:
			'We would if we could. But more than 8 billion people live on Earth. So we have to choose. We start with the people who need it most. Seven steps get us there.',
		countries: [
			{ code: 'sl', name: 'Sierra Leone' },
			{ code: 'gh', name: 'Ghana' },
			{ code: 'lr', name: 'Liberia' },
		],
		labels: {
			previous: 'Previous step',
			next: 'Next step',
			startOver: 'Start over',
			programs: 'Our programs',
		},
		steps: [
			{
				name: 'Everyone',
				nextLabel: 'Next: People in extreme poverty',
				number: '8.3 billion',
				title: '8.3 billion people on Earth',
				text: 'Far more than we could ever reach with a universal basic income.',
			},
			{
				name: 'People in extreme poverty',
				nextLabel: 'Next: People in Sub-Saharan Africa',
				number: '810 million',
				title: '810 million people in extreme poverty',
				text: "They live on less than $3 a day. That's 1 in 10 people.",
			},
			{
				name: 'People in Sub-Saharan Africa',
				nextLabel: 'Next: People in Sierra Leone, Ghana and Liberia',
				number: '580 million',
				title: '580 million of them in Sub-Saharan Africa',
				text: '7 in 10 people in extreme poverty live south of the Sahara.',
			},
			{
				name: 'People in',
				nextLabel: 'Next: People in poor communities',
				number: '16 million',
				title: '16 million people in poverty in',
				text: 'They live in poverty in the three countries where we work today.',
			},
			{
				name: 'People in poor communities',
				nextLabel: 'Next: People become candidates',
				number: '2,000',
				title: '2,000 people in poor communities',
				text: "Our 12 local partners know where poverty is deepest. Together, they've nominated 11 communities.",
			},
			{
				name: 'People become candidates',
				nextLabel: 'Next: People became recipients',
				number: '1,200',
				title: '1,200 people become candidates',
				text: 'Everyone over 16 in these communities becomes a candidate.',
			},
			{
				name: 'People became recipients',
				number: '600',
				title: '600 people became recipients',
				text: 'A random draw decides who gets Social Income. Your donations decide how many.',
			},
		],
	},
} satisfies Meta<typeof SelectionFunnel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Countries: Story = {
	args: { initialStep: 3, autoplay: false },
};

export const Pool: Story = {
	args: { initialStep: 5, autoplay: false },
};

export const RandomDraw: Story = {
	args: { initialStep: 6, autoplay: false },
};

// White card with dark text and dots, for light sections
export const Light: Story = {
	args: { appearance: 'light' },
};

export const LightRandomDraw: Story = {
	args: { appearance: 'light', initialStep: 6, autoplay: false },
};

export const ReducedMotion: Story = {
	args: { reducedMotion: true },
};
