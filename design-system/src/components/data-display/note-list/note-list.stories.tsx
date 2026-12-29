import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../../actions/button/button';
import { NoteComposer } from '../../forms/note-composer/note-composer';
import { NoteList } from './note-list';

const meta = {
	title: 'Data Display/Note List',
	component: NoteList,
	tags: ['autodocs'],
	decorators: [
		(Story) => (
			<div className="w-[32rem]">
				<Story />
			</div>
		),
	],
	args: {
		ariaLabel: 'Notes',
		emptyMessage: 'No notes yet.',
		items: [
			{
				id: '4',
				title: 'More payouts than expected (38/36)',
				label: 'Flagged',
				labelVariant: 'destructive',
				highlighted: true,
				author: 'Automatic check',
				date: '6 hours ago',
				dateDetail: '14.12.2026, 08:00',
				text: '38 payouts reached the recipient, but the program plans 36. Flagged with the payout of 15.11.2026.',
				action: { label: 'Add note', onClick: () => undefined },
			},
			{
				id: '3',
				author: 'Jonas Meier',
				date: '2 days ago',
				dateDetail: '12.12.2026, 16:05',
				text: 'Asked the local partner for the mobile money statements of October and November.',
			},
			{
				id: '1',
				title: 'Flagged for review',
				label: 'Resolved',
				labelVariant: 'verified',
				collapsible: true,
				author: 'Jonas Meier',
				date: '4 days ago',
				dateDetail: '10.12.2026, 11:20',
				text: 'The recipient reported a second phone number in the last survey.\nPlease check before the next payout.',
				replies: [
					{
						id: '2b',
						author: 'Aminata Kamara',
						date: '3 days ago',
						dateDetail: '11.12.2026, 09:41',
						text: 'Called the recipient: the old phone was lost, the new number is theirs.',
					},
					{
						id: '2a',
						author: 'Jonas Meier',
						date: '4 days ago',
						dateDetail: '10.12.2026, 15:02',
						text: 'Phone was off, will try again tomorrow.',
					},
				],
			},
		],
	},
	parameters: {
		docs: {
			description: {
				component:
					'Notes people left on a record, newest first, each on a card: author, date, an optional label for what the note did or the state of the entry, and the text with its line breaks. A card with a title heads a thread, e.g. a flag, with its label on the right and the notes that belong to it indented below. A collapsible card starts closed to its title and opens on a click, e.g. a resolved flag. A highlighted card shows its text larger, e.g. the flag that is open now. A card can end in an action, such as "Add note", or in further content, such as the form to add a note. Clicking a date shows the exact date and time.',
			},
		},
	},
} satisfies Meta<typeof NoteList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithReplyForm: Story = {
	args: {
		items: [
			{
				id: '1',
				title: 'Flagged for review',
				label: 'Flagged',
				labelVariant: 'destructive',
				highlighted: true,
				author: 'Jonas Meier',
				date: '2 hours ago',
				dateDetail: '14.12.2026, 11:20',
				text: 'The recipient reported a second phone number in the last survey.',
				footer: (
					<NoteComposer
						label="Note"
						value=""
						onChange={() => undefined}
						placeholder="What did you check, and what did you find?"
						actions={<Button size="sm">Save note</Button>}
					/>
				),
			},
			{
				id: '2',
				title: 'More payouts than expected (37/36)',
				label: 'Resolved',
				labelVariant: 'verified',
				author: 'Automatic check',
				date: '03.10.2026',
				dateDetail: '03.10.2026, 08:00',
				text: '37 payouts reached the recipient, but the program plans 36.',
				collapsible: true,
				action: { label: 'Add note', onClick: () => undefined },
			},
		],
	},
};

export const WithoutLabels: Story = {
	args: {
		items: [
			{ id: '1', author: 'Aminata Kamara', date: '14.12.2026, 09:41', text: 'Called the recipient, all fine.' },
			{ id: '2', author: 'Jonas Meier', date: '12.12.2026, 16:05', text: 'Phone was off, will try again tomorrow.' },
		],
	},
};

export const Empty: Story = {
	args: { items: [] },
};
