import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../../actions/button/button';
import { CtaBanner } from './cta-banner';

const meta = {
	title: 'Layout/CtaBanner',
	component: CtaBanner,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'A dark, rounded banner that invites the reader to one action, such as starting a fundraiser. An optional background image fades into the dark fill behind the text. `size="compact"` fits a narrow place such as the end of a list in a dialog.',
			},
		},
	},
	args: {
		title: 'Start your own fundraising campaign',
		description:
			'A birthday, a marathon, a wedding — any occasion can fund a Social Income. Pick a program, set a goal, share your page.',
		action: <Button variant="secondary">Start your campaign</Button>,
	},
} satisfies Meta<typeof CtaBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithImage: Story = {
	args: {
		imageSrc: '/assets/storybook/market-sierra-leone.jpg',
	},
};

export const WithImagePosition: Story = {
	args: {
		imageSrc: '/assets/storybook/market-sierra-leone.jpg',
		imagePosition: '60% 78%',
	},
};

export const WithoutImage: Story = {};

export const TitleOnly: Story = {
	args: {
		description: undefined,
	},
};

export const Compact: Story = {
	args: {
		size: 'compact',
		title: 'Everyone started with their first commit.',
		description: undefined,
		action: <Button variant="secondary">Start now</Button>,
	},
	decorators: [
		(Story) => (
			<div className="max-w-md">
				<Story />
			</div>
		),
	],
};
