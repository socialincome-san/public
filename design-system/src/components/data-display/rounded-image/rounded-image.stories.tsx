import { type Meta, type StoryObj } from '@storybook/nextjs-vite';
import { RoundedImage } from './rounded-image';

const meta = {
	title: 'Data Display/Rounded Image',
	component: RoundedImage,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'An image with rounded corners for running content. It fills the width of its parent and keeps its proportions.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="w-96">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof RoundedImage>;

export default meta;
type Story = StoryObj;

export const Default: Story = {
	render: () => (
		<RoundedImage src="/assets/storybook/market-sierra-leone.jpg" alt="Market in Sierra Leone" width={1600} height={1067} />
	),
};

export const Vector: Story = {
	render: () => <RoundedImage src="/assets/storybook/placeholder-portrait.svg" alt="Portrait placeholder" vector />,
};
