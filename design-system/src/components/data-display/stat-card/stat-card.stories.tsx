import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { GitCommitHorizontal, GitFork, Star } from 'lucide-react';
import { TrendBars } from '../trend-bars/trend-bars';
import { StatCard } from './stat-card';

const WEEKLY_COMMITS = [
	12, 18, 9, 22, 31, 14, 8, 19, 27, 35, 21, 16, 11, 24, 38, 29, 17, 13, 6, 15, 26, 33, 41, 28, 19, 12, 9, 4, 14, 23, 36, 44,
	30, 22, 18, 25, 39, 47, 34, 20, 15, 27, 42, 52, 37, 26, 31, 45, 58, 40, 29, 34,
];

const commitBars = (
	<TrendBars
		values={WEEKLY_COMMITS}
		description="Commits per week in the last 12 months"
		startLabel="Dec 2025"
		endLabel="Dec 2026"
	/>
);

const meta = {
	title: 'Data Display/Stat Card',
	component: StatCard,
	tags: ['autodocs'],
	args: {
		label: 'Stars',
		value: '169',
		icon: <Star />,
	},
	parameters: {
		docs: {
			description: {
				component:
					'One number that speaks for itself, with what was added lately and, optionally, a chart of how it got there. The number scales with the width of the card. With `href` the whole card links to the source of the number.',
			},
		},
	},
} satisfies Meta<typeof StatCard>;

export default meta;

type Story = StoryObj<typeof meta>;

const narrow: Story['decorators'] = [
	(Story) => (
		<div className="w-72">
			<Story />
		</div>
	),
];

export const Default: Story = { decorators: narrow };

export const WithChange: Story = {
	decorators: narrow,
	args: { change: '+38', changeLabel: 'in the last 12 months' },
};

export const Linked: Story = {
	decorators: narrow,
	args: { change: '+38', changeLabel: 'in the last 12 months', href: 'https://github.com' },
};

export const Primary: Story = {
	decorators: narrow,
	args: { surface: 'primary', change: '+38', changeLabel: 'in the last 12 months', href: 'https://github.com' },
};

export const WithChart: Story = {
	decorators: narrow,
	args: {
		label: 'Forks',
		value: '71',
		icon: <GitFork />,
		change: '+14',
		changeLabel: 'in the last 12 months',
		children: (
			<TrendBars values={[1, 0, 2, 1, 0, 0, 3, 1, 1, 2, 2, 1]} description="New forks per month in the last 12 months" />
		),
	},
};

export const Large: Story = {
	args: {
		label: 'Commits',
		value: '2,719',
		icon: <GitCommitHorizontal />,
		change: '+1,342',
		changeLabel: 'in the last 12 months',
		href: 'https://github.com',
		surface: 'primary',
		size: 'lg',
		children: commitBars,
	},
	decorators: [
		(Story) => (
			<div className="w-3xl max-w-full">
				<Story />
			</div>
		),
	],
};

export const Group: Story = {
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				story:
					'The leading number takes two columns and both rows from `lg` on; the grid belongs to the parent. Its chart fills the height the two cards next to it give it.',
			},
		},
	},
	render: () => (
		<ul className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
			<li className="col-span-2 lg:row-span-2">
				<StatCard
					label="Commits"
					value="2,719"
					icon={<GitCommitHorizontal />}
					change="+1,342"
					changeLabel="in the last 12 months"
					href="https://github.com"
					surface="primary"
					size="lg"
				>
					{commitBars}
				</StatCard>
			</li>
			<li>
				<StatCard
					label="Stars"
					value="169"
					icon={<Star />}
					change="+38"
					changeLabel="in the last 12 months"
					href="https://github.com"
				/>
			</li>
			<li>
				<StatCard
					label="Forks"
					value="71"
					icon={<GitFork />}
					change="+14"
					changeLabel="in the last 12 months"
					href="https://github.com"
				/>
			</li>
		</ul>
	),
};
