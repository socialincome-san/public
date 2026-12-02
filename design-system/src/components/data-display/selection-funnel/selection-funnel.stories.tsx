import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../../actions/button/button';
import { PeopleIcon } from '../../icons/custom-icons/custom-icons';
import { Badge } from '../badge/badge';
import { SelectionFunnel } from './selection-funnel';

const meta = {
	title: 'Data Display/SelectionFunnel',
	component: SelectionFunnel,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component: [
					'How 8 billion people narrow down to the people who receive Social Income, as one card.',
					'**Steps.** An ordered list in which each step adds a filter to the one before, with the number leading. `stepPrefix` goes in front of every label ("Everyone on Earth", "Everyone living in extreme poverty", "Everyone in Sub-Saharan Africa"); on the active step the label after it is highlighted. Steps already passed are dimmed. In the row of columns the numbers that have a `shortNumber` ("8.3B") all show it as soon as one of them would take two lines. `flags` on a step shows round flags after its label, each with the country name in a tooltip. An optional `cardTitle` runs across the top and may hold a `Badge`; `cardText` adds one sentence below it.',
					'**Stacked list.** Below 1024px the steps stack. When every step has a `value`, each gets a bar behind it: 66px for the smallest step, the next ones in proportion to it, and the large ones sharing the rest of the width on a logarithmic scale. Bars are filled for steps passed, highlighted for the current one (which fills up while it plays) and dashed for those not reached.',
					'**Map.** A dotted globe unrolls into a flat map that zooms in step by step, gathers the communities into one pool, labeled with `labels.pool`, and draws: the people picked get a tick and move over into a second circle, and the two circles are labeled with `labels.candidates` and `labels.recipients`. Each half of the map is a button, back on the left and on (or start over) on the right; a sideways swipe and the arrow keys do the same. With a mouse a round control appears on hover or focus, on touch screens both stay in the bottom corners. The map is decorative, fixed to seven stages and to Sierra Leone, Liberia and Ghana (`npm run generate:selection-funnel-dots` rebuilds its dots), and loads its dots only when the card comes close.',
					'**Text below the map.** The current step as one sentence: its number, large, and a `text` that carries on from it. `<strong>` marks the sentence that leads on to the next step, links are underlined, and an optional `action` such as a donate button sits to the right. `source` names where the number comes from, with `sourceNote` in a tooltip. Without any `text` or `action` the card ends with the map.',
					'**Motion.** The list builds up once when the card comes on screen, then the steps play through once and stop at the last one. A pointer over the card or keyboard focus in it pauses them; a step chosen by hand becomes the one they carry on from once the pointer and focus have left. With reduced motion nothing plays and every step shows its end state. The map is hidden from screen readers.',
				].join('\n\n'),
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
		initialStep: { control: 'select', options: [0, 1, 2, 3, 4, 5, 6] },
		autoplay: { control: 'boolean' },
		reducedMotion: { control: 'boolean' },
	},
	// A new initial step or setting starts the card over
	render: (args) => <SelectionFunnel key={`${args.initialStep}-${args.autoplay}-${args.reducedMotion}`} {...args} />,
	args: {
		cardTitle: (
			<>
				From 8.3 billion to
				<Badge variant="gradient-outline" size="xl">
					<PeopleIcon />
					600 Recipients
				</Badge>
			</>
		),
		cardText: 'Each step narrows the group further, until a lottery picks our recipients.',
		stepPrefix: 'Everyone',
		labels: {
			previous: 'Previous step',
			next: 'Next step',
			startOver: 'Start over',
			pool: 'Pool for lottery',
			candidates: 'Candidates',
			recipients: 'Recipients',
		},
		steps: [
			{
				label: 'on Earth',
				nextLabel: 'Next: living in extreme poverty',
				number: '8.3 billion',
				shortNumber: '8.3B',
				value: 8_300_000_000,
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
				shortNumber: '810M',
				value: 810_000_000,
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
				shortNumber: '580M',
				value: 580_000_000,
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
				shortNumber: '20M',
				value: 20_000_000,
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
				value: 2000,
				text: (
					<>
						of them live in 11 poor communities. Our 12 <a href="/local-partners">local partners</a> nominated them,{' '}
						<strong>because nobody knows these countries better.</strong>
					</>
				),
			},
			{
				label: 'aged over 16',
				nextLabel: 'Next: drawn by lottery',
				number: '1,200',
				value: 1200,
				text: (
					<>
						of them are over 16. <strong>All of them become candidates for Social Income.</strong>
					</>
				),
			},
			{
				label: 'drawn by lottery',
				action: <Button variant="secondary">Donate</Button>,
				number: '600',
				value: 600,
				text: (
					<>
						of them were drawn by lottery to receive a Social Income.{' '}
						<strong>
							<a href="/get-involved">Donate</a> to include more people in the next draw.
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

// Only the steps and the map: no card title, and neither text nor action below the map
export const Minimal: Story = {
	args: { cardTitle: undefined, cardText: undefined },
	render: (args) => (
		<SelectionFunnel
			key={`${args.initialStep}-${args.autoplay}-${args.reducedMotion}`}
			{...args}
			steps={args.steps.map((step) => ({ ...step, text: undefined, source: undefined, action: undefined }))}
		/>
	),
};

// As narrow as the text of an article: the numbers of the row would take two lines, so they show their short forms
export const ShortNumbers: Story = {
	args: { autoplay: false },
	decorators: [
		(Story) => (
			<div className="mx-auto max-w-3xl">
				<Story />
			</div>
		),
	],
};

export const Countries: Story = {
	args: { initialStep: 3, autoplay: false },
};

export const Pool: Story = {
	args: { initialStep: 5, autoplay: false },
};

export const RandomDraw: Story = {
	args: { initialStep: 6, autoplay: false },
};

export const ReducedMotion: Story = {
	args: { reducedMotion: true },
};
