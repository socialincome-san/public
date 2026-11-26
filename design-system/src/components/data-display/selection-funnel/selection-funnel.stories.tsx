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
					'How 8 billion people narrow down to the people in our programs, and why, in one card. A dotted globe turns and unrolls into a flat map, which zooms in step by step: the world, Africa, Sub-Saharan Africa, Sierra Leone, Liberia and Ghana, their communities, one pool of candidates and the random draw into programs. The tabs, the back and next buttons and the arrow keys move between steps; the caption above the map gives the reason for each step and is announced to screen readers, the map itself is decorative. It plays on its own until someone uses the controls, pauses while off screen or in a background tab, and loads its dots only when it comes close. With reduced motion it does not play and every step shows its end state. `appearance` switches between the dark card and a light one with dark text and dots; the map takes its colors from the same tokens as the text. The map is fixed to these seven stages and to Sierra Leone, Liberia and Ghana (`npm run generate:selection-funnel-dots` rebuilds its dots); it follows the first seven `steps`, and pointer or keyboard focus on the card holds the autoplay; every label comes in as text, including the `position` of each step ("Step 3/7") and `nextLabel`. Steps take `sourceHref` for the source of their number.',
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
			'We would if we could. Universal basic income means reaching everyone, and that is the spirit we work in. But there are more than 8 billion people on Earth. So we start where each dollar changes the most.',
		introCaption: 'How we narrow it down from 8 billion to 1,200 people, and why.',
		labels: {
			previous: 'Previous step',
			next: 'Next step',
			startOver: 'Start over',
			source: 'Source',
			programs: 'Our programs',
		},
		steps: [
			{
				name: 'World',
				position: 'Step 1/7',
				nextLabel: 'Next: Africa',
				kind: 'Universal',
				number: '≈ 810 million',
				label: 'people live in extreme poverty worldwide',
				caption: 'Every person on Earth, 8.3 billion. One in ten lives in extreme poverty.',
				text: 'Universal basic income means reaching everyone. That is the spirit we work in, and where we would start if we could.',
				sourceHref:
					'https://blogs.worldbank.org/en/opendata/september-2026-global-poverty-update-from-the-world-bank--one-in',
			},
			{
				name: 'Africa',
				position: 'Step 2/7',
				nextLabel: 'Next: Sub-Sahara',
				kind: 'Continent',
				number: '> 580 million',
				label: 'people in extreme poverty live in Africa',
				caption: 'Africa, where most people in extreme poverty live.',
				text: 'We start where poverty is most concentrated. Today, most people in extreme poverty live in Africa.',
				sourceHref:
					'https://documents1.worldbank.org/curated/en/099045009172613939/txt/IDU-b0fd1e84-2a98-44de-9bb2-d2ac3f5e0e2a.txt',
			},
			{
				name: 'Sub-Sahara',
				position: 'Step 3/7',
				nextLabel: 'Next: High-poverty countries',
				kind: 'Region',
				number: '7 in 10',
				label: "of the world's extremely poor live south of the Sahara",
				caption: 'Sub-Saharan Africa, home to 7 in 10 people in extreme poverty.',
				text: 'About 580 million people south of the Sahara live on less than $3 a day, almost half of everyone in the region.',
				sourceHref:
					'https://documents1.worldbank.org/curated/en/099045009172613939/txt/IDU-b0fd1e84-2a98-44de-9bb2-d2ac3f5e0e2a.txt',
			},
			{
				name: 'High-poverty countries',
				position: 'Step 4/7',
				nextLabel: 'Next: Communities in poverty',
				kind: 'Sierra Leone, Ghana, Liberia',
				number: '≈ 16 million',
				label: 'people live below the national poverty line',
				caption: 'Sierra Leone, Liberia and Ghana.',
				text: 'In Sierra Leone, 57% of people live below the national poverty line of about $41 a month per adult (2018).',
				sourceHref: 'https://data.worldbank.org/indicator/SI.POV.NAHC?locations=SL-LR-GH',
			},
			{
				name: 'Communities in poverty',
				position: 'Step 5/7',
				nextLabel: 'Next: Pool of candidates',
				kind: 'Within each country',
				number: '11 communities',
				label: 'nominated by local partners',
				caption: 'Communities nominated by local partners and visited by our team.',
				text: 'Local partners nominate entire communities, not individual people. Our country office team visits each one.',
			},
			{
				name: 'Pool of candidates',
				position: 'Step 6/7',
				nextLabel: 'Next: Random draw',
				kind: 'Equal chance',
				number: '1,200 people',
				label: 'in the pool today',
				caption: 'All the nominated communities come together in one pool of different people.',
				text: 'Everyone in these communities who lives in poverty enters the pool. Everyone qualifies, and everyone is equally deserving.',
			},
			{
				name: 'Random draw',
				position: 'Step 7/7',
				kind: 'Chance',
				number: '180 recipients',
				label: 'in 4 programs',
				caption: 'Chance decides who joins one of our 4 programs.',
				text: "A lottery picks who's next. Once it runs, nobody can change the result, not even us. Everyone drawn joins one of our programs and receives a monthly income straight to their mobile phone, for as long as the program runs.",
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
