import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TermTooltip } from './term-tooltip';

const meta = {
	title: 'Overlays/TermTooltip',
	component: TermTooltip,
	tags: ['autodocs'],
	args: {
		children: 'Academic affiliations',
		description: 'Universities where our volunteers studied, taught or did research, or still do today.',
	},
	parameters: {
		docs: {
			description: {
				component:
					'A term with a dotted underline that explains itself in a tooltip on hover, focus or tap. It takes the color and size of the text around it.',
			},
		},
	},
} satisfies Meta<typeof TermTooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const InMutedText: Story = {
	render: (args) => (
		<p className="text-muted-foreground text-sm">
			<TermTooltip {...args} />
		</p>
	),
};

export const OnDarkSurface: Story = {
	args: { surface: 'dark' },
	render: (args) => (
		<div className="bg-foreground text-primary-foreground/75 rounded-3xl p-10 text-sm scheme-dark">
			<TermTooltip {...args} />
		</div>
	),
};
