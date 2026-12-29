import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { Button } from '../../actions/button/button';
import { NoteComposer } from './note-composer';

const actions = (
	<>
		<Button variant="outline" size="sm">
			Save note and keep flag
		</Button>
		<Button size="sm">Unflag</Button>
	</>
);

const meta = {
	title: 'Forms/Note Composer',
	component: NoteComposer,
	tags: ['autodocs'],
	decorators: [
		(Story) => (
			<div className="w-[32rem]">
				<Story />
			</div>
		),
	],
	args: {
		label: 'Note',
		value: '',
		onChange: () => undefined,
		placeholder: 'What did you check, and what did you find?',
		hint: 'At least 20 characters.',
		actions,
	},
	render: function Render(args) {
		const [value, setValue] = useState(args.value);

		return <NoteComposer {...args} value={value} onChange={setValue} />;
	},
	parameters: {
		docs: {
			description: {
				component:
					'A text field for a note together with its actions, e.g. to save the note or to save it and change the state of the record at the same time.',
			},
		},
	},
} satisfies Meta<typeof NoteComposer>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Filled: Story = {
	args: {
		value: 'Checked with the local partner: the extra payouts were a duplicate import.',
		hint: undefined,
	},
};

export const WithError: Story = {
	args: {
		value: 'Too short',
		hint: '11 more characters needed.',
		error: 'The note could not be saved. Please try again.',
	},
};

export const Disabled: Story = {
	args: {
		value: 'Saving this note…',
		disabled: true,
		actions: (
			<>
				<Button variant="outline" size="sm" disabled>
					Save note
				</Button>
				<Button size="sm" disabled>
					Flag for review
				</Button>
			</>
		),
	},
};
