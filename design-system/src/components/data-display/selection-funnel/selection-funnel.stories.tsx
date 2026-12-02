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
					'How 8 billion people narrow down to the people who receive Social Income. The steps form an ordered list that reads as one sentence, each step adding a filter to the one before ("Everyone … living in extreme poverty … in Sub-Saharan Africa"), with the number leading each step; an optional `cardTitle` runs across the top of the card, with `<strong>` for the part that should stand out. Each half of the map is a button: the left one goes a step back, the right one a step on, and a sideways swipe does the same; with a mouse a round arrow appears on hover, on touch screens both arrows stay in the bottom corners. Below the list a dotted globe unrolls into a flat map, which zooms in step by step, gathers the communities into one pool and ticks the people the draw picks. Under the map the current step stands as one sentence: its number, large, and a `text` that carries on from it ("810 million / of them live in extreme poverty …"), with `<strong>` for the sentence that leads on to the next step, and the `source` in small print where the number is not our own; `sourceNote` says what exactly it counts, and for which year, in a tooltip on the source. The list builds up once when the card comes on screen, then the steps play through once and stop; choosing a step, the back and next buttons or focus take over, and the last step offers to start over. With reduced motion nothing plays and every step shows its end state. The ellipsis before each label is hidden from screen readers, and `flags` on a step shows round flags with the country names read out instead. The map is decorative, fixed to seven stages and to Sierra Leone, Liberia and Ghana (`npm run generate:selection-funnel-dots` rebuilds its dots), and loads its dots only when the card comes close. `appearance` switches between the dark card and a light one.',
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
		cardTitle: (
			<>
				<strong>From 8.3 billion to 600:</strong> How we select our recipients
			</>
		),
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
				text: (
					<>
						people live on Earth. We would love to reach every one of them. <strong>We can't, so we have to focus.</strong>
					</>
				),
				source: 'United Nations',
				sourceNote: 'UN World Population Prospects. World population in 2026.',
			},
			{
				label: 'living in extreme poverty',
				nextLabel: 'Next: in Sub-Saharan Africa',
				number: '810 million',
				text: (
					<>
						of them live in extreme poverty, on less than $3 a day. That's 1 in 10 people.{' '}
						<strong>We start with them.</strong>
					</>
				),
				source: 'World Bank',
				sourceNote: 'World Bank Poverty and Inequality Platform. People living on less than $3 a day in 2026.',
			},
			{
				label: 'in Sub-Saharan Africa',
				nextLabel: 'Next: in Sierra Leone, Ghana and Liberia',
				number: '580 million',
				text: (
					<>
						of them live in Sub-Saharan Africa. That is 7 in 10 people in extreme poverty.{' '}
						<strong>So we focus there.</strong>
					</>
				),
				source: 'World Bank',
				sourceNote:
					'World Bank Poverty and Inequality Platform. People in Sub-Saharan Africa living on less than $3 a day in 2024.',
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
				text: (
					<>
						of them live in Sierra Leone, Ghana and Liberia.{' '}
						<strong>These are the three countries where we work today.</strong>
					</>
				),
				source: 'World Bank',
				sourceNote:
					'World Bank Macro Poverty Outlook and UN population data. People living on less than $3 a day in 2025: 50.9% in Sierra Leone, 38.7% in Ghana, 36.1% in Liberia.',
			},
			{
				label: 'in poor communities',
				nextLabel: 'Next: aged over 16',
				number: '2,000',
				text: (
					<>
						of them live in 11 poor communities.{' '}
						<strong>
							Our 12 <a href="/local-partners">local partners</a> nominated them.
						</strong>
					</>
				),
			},
			{
				label: 'aged over 16',
				nextLabel: 'Next: drawn by lottery',
				number: '1,200',
				text: (
					<>
						of them are over 16. <strong>All of them become candidates for Social Income.</strong>
					</>
				),
			},
			{
				label: 'drawn by lottery',
				number: '600',
				text: (
					<>
						of them were drawn by lottery and receive Social Income.{' '}
						<strong>
							Your <a href="/get-involved">donations</a> decide how many people we can include.
						</strong>
					</>
				),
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
