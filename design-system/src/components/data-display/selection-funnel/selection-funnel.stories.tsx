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
					'How 8 billion people narrow down to the people who receive Social Income. The steps form an ordered list that reads as one sentence, each step adding a filter to the one before ("Everyone … living in extreme poverty … in Sub-Saharan Africa"), with the number leading each step. Below the list a dotted globe unrolls into a flat map, which zooms in step by step, gathers the communities into one pool and ticks the people the draw picks. Under the map the current step stands as one sentence: its number, large, and a `text` that carries on from it ("810 million / of them live in extreme poverty …"), with the `source` below in small print where the number is not our own; `sourceNote` says what exactly it counts, and for which year, in a tooltip on the source. The list builds up once when the card comes on screen, then the steps play through once and stop; choosing a step, the back and next buttons or focus take over, and the last step offers to start over. With reduced motion nothing plays and every step shows its end state. The ellipsis before each label is hidden from screen readers, and `flags` on a step shows round flags with the country names read out instead. The map is decorative, fixed to seven stages and to Sierra Leone, Liberia and Ghana (`npm run generate:selection-funnel-dots` rebuilds its dots), and loads its dots only when the card comes close. `appearance` switches between the dark card and a light one.',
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
		title: 'Why not give everyone a universal basic income?',
		description:
			'We would if we could. But more than 8 billion people live on Earth. So we have to choose. We start with the people who need it most. Seven steps get us there.',
		labels: {
			previous: 'Previous step',
			next: 'Next step',
			startOver: 'Start over',
		},
		steps: [
			{
				label: 'Everyone',
				nextLabel: 'Next: living in extreme poverty',
				number: '8.3 billion',
				text: "people live on Earth. We would love to reach every one of them. We can't, so we have to focus.",
				source: 'United Nations',
				sourceNote: '2026. Projection from the UN World Population Prospects 2024, rounded.',
			},
			{
				label: 'living in extreme poverty',
				nextLabel: 'Next: in Sub-Saharan Africa',
				number: '810 million',
				text: "of them live in extreme poverty, on less than $3 a day. That's 1 in 10 people. We start with them.",
				source: 'World Bank',
				sourceNote: '2026. People living on less than $3 a day (2021 prices), rounded.',
			},
			{
				label: 'in Sub-Saharan Africa',
				nextLabel: 'Next: in Sierra Leone, Ghana and Liberia',
				number: '580 million',
				text: 'of them live in Sub-Saharan Africa. That is 7 in 10 people in extreme poverty, so we focus there.',
				source: 'World Bank',
				sourceNote: '2024. People in Sub-Saharan Africa living on less than $3 a day (2021 prices), rounded.',
			},
			{
				label: 'in',
				flags: {
					countries: [
						{ code: 'sl', name: 'Sierra Leone' },
						{ code: 'gh', name: 'Ghana' },
						{ code: 'lr', name: 'Liberia' },
					],
					label: 'Sierra Leone, Ghana and Liberia',
				},
				nextLabel: 'Next: in poor communities',
				number: '20 million',
				text: 'of them live in Sierra Leone, Ghana and Liberia, the three countries where we work today.',
				source: 'World Bank',
				sourceNote:
					'2025. Calculated from the share of people living on less than $3 a day (Sierra Leone 50.9%, Ghana 38.7%, Liberia 36.1%) and UN population data, rounded.',
			},
			{
				label: 'in poor communities',
				nextLabel: 'Next: aged over 16',
				number: '2,000',
				text: 'of them live in 11 communities nominated by our 12 local partners.',
			},
			{
				label: 'aged over 16',
				nextLabel: 'Next: drawn by lottery',
				number: '1,200',
				text: 'of them are over 16. All of them become candidates for Social Income.',
			},
			{
				label: 'drawn by lottery',
				number: '600',
				text: 'of them were drawn by lottery and receive Social Income. Your donations decide how many people we can include.',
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
