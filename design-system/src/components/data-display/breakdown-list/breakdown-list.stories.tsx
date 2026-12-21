import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TextLink } from '../../actions/text-link/text-link';
import { Progress } from '../../feedback/progress/progress';
import { BreakdownList, BreakdownRow } from './breakdown-list';

const meta = {
	title: 'Data Display/Breakdown List',
	component: BreakdownList,
	tags: ['autodocs'],
	args: {
		ariaLabel: 'Where the money comes from',
		children: (
			<>
				<BreakdownRow label="Individuals" value="68%" description="Monthly contributions" />
				<BreakdownRow label="Institutions" value="32%" description="Foundations and companies" />
			</>
		),
	},
	parameters: {
		docs: {
			description: {
				component:
					'A list of labelled figures, each with a short description, e.g. the parts of a total or the key numbers of an organization. A row can carry a colour marker that ties it to a chart segment and content of its own below the text, such as a progress bar.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="max-w-md">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof BreakdownList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithMarkers: Story = {
	args: {
		children: (
			<>
				<BreakdownRow
					label="Individuals"
					value="68%"
					description="Monthly contributions"
					markerColor="hsl(var(--chart-1))"
				/>
				<BreakdownRow
					label="Institutions"
					value="32%"
					description="Foundations and companies"
					markerColor="hsl(var(--chart-2))"
				/>
			</>
		),
	},
};

export const WithProgress: Story = {
	args: {
		ariaLabel: 'Conditions met',
		children: (
			<>
				<BreakdownRow label="Mobile money" value="41 of 54" description="Countries with a mobile money service">
					<Progress value={76} />
				</BreakdownRow>
				<BreakdownRow label="Political stability" value="23 of 54" description="Countries stable enough for a program">
					<Progress value={43} />
				</BreakdownRow>
			</>
		),
	},
};

export const ProportionalFigures: Story = {
	args: {
		ariaLabel: 'Key figures',
		children: (
			<>
				<BreakdownRow
					label="People using the service every month"
					value="45 million+"
					figures="proportional"
					description={
						<TextLink href="#" variant="inherit">
							Annual report, 2025
						</TextLink>
					}
				/>
				<BreakdownRow
					label="Share of all mobile money accounts"
					value="31.9%"
					figures="proportional"
					description="Regulator, 2026"
				/>
			</>
		),
	},
};
