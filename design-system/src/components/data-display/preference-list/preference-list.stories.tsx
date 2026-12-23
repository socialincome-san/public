import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../../actions/button/button';
import { PreferenceList } from './preference-list';

const meta = {
	title: 'Data Display/Preference List',
	component: PreferenceList,
	tags: ['autodocs'],
	decorators: [
		(Story) => (
			<div className="max-w-3xl">
				<Story />
			</div>
		),
	],
	args: {
		items: [
			{
				id: 'newsletter',
				title: 'Monthly newsletter',
				description: 'Stories and updates from Social Income once a month.',
				status: 'Subscribed',
				action: (
					<Button variant="outline" size="sm">
						Unsubscribe
					</Button>
				),
			},
			{
				id: 'welcome',
				title: 'Welcome series',
				description: 'A short series introducing you to Social Income.',
				status: '2 out of 4 emails received',
				progress: 50,
				action: (
					<Button variant="outline" size="sm">
						Stop series
					</Button>
				),
			},
			{
				id: 'donations',
				title: 'Donations & impact',
				description: 'Updates on the impact of your donations and new campaigns to support.',
				status: 'Not subscribed',
				action: <Button size="sm">Subscribe</Button>,
			},
		],
	},
	parameters: {
		docs: {
			description: {
				component:
					'Settings a person can switch, one per row: what it is, its current state, optionally as a bar, and the action that changes it.',
			},
		},
	},
} satisfies Meta<typeof PreferenceList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutActions: Story = {
	args: {
		items: [
			{
				id: 'welcome',
				title: 'Welcome series',
				description: 'A short series introducing you to Social Income.',
				status: 'Completed',
				progress: 100,
			},
		],
	},
};
