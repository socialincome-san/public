import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { LayoutGrid, List } from 'lucide-react';
import { type ComponentProps, useState } from 'react';

import { SegmentedToggle } from './segmented-toggle';

const options = [
	{ value: 'monthly', label: 'Monthly' },
	{ value: 'once', label: 'Once' },
] as const;

const meta = {
	title: 'Actions/SegmentedToggle',
	component: SegmentedToggle,
	tags: ['autodocs'],
} satisfies Meta<typeof SegmentedToggle>;

export default meta;

type Story = StoryObj<typeof meta>;

const viewOptions = [
	{ value: 'cards', label: 'Cards', icon: <LayoutGrid /> },
	{ value: 'list', label: 'List', icon: <List /> },
];

type ExampleProps = Pick<ComponentProps<typeof SegmentedToggle>, 'options' | 'size' | 'aria-label'>;

const SegmentedToggleExample = (props: ExampleProps) => {
	const [value, setValue] = useState(props.options[0].value);

	return <SegmentedToggle {...props} value={value} onValueChange={setValue} />;
};

export const Default: Story = {
	args: {
		options,
		value: 'monthly',
		onValueChange: () => undefined,
	},
	render: () => <SegmentedToggleExample options={options} />,
};

export const LargeWithIcons: Story = {
	args: {
		options: viewOptions,
		value: 'cards',
		onValueChange: () => undefined,
	},
	render: () => <SegmentedToggleExample options={viewOptions} size="lg" aria-label="Show events as" />,
};
