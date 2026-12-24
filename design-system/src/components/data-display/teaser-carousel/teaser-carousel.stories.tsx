import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TeaserCarousel } from './teaser-carousel';

const items = [
	{ title: 'A morning at the market', src: '/assets/storybook/market-sierra-leone.jpg' },
	{ title: 'What changes when an income arrives every month', src: '/assets/storybook/timeline-recipient.webp' },
	{ title: 'Why people give one percent', src: '/assets/storybook/timeline-donor.webp' },
].map(({ title, src }, index) => ({
	id: `story-${index + 1}`,
	title,
	href: `#story-${index + 1}`,
	image: { src },
	selectLabel: `Show story ${index + 1}`,
}));

const meta = {
	title: 'Data Display/Teaser Carousel',
	component: TeaserCarousel,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A group of stories in one large card. Each slide shows an image, its title and a link; arrows, bars, swiping and the arrow keys switch between them. The layout follows the width of the container.',
			},
		},
	},
	args: {
		label: 'Stories',
		items,
		linkLabel: 'Read this story',
		previousLabel: 'Previous story',
		nextLabel: 'Next story',
	},
} satisfies Meta<typeof TeaserCarousel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Narrow: Story = {
	render: (args) => (
		<div className="w-80">
			<TeaserCarousel {...args} />
		</div>
	),
};

export const InNarrowColumn: Story = {
	render: (args) => (
		<div className="w-46">
			<TeaserCarousel {...args} />
		</div>
	),
};

export const SingleItem: Story = {
	args: { items: items.slice(0, 1) },
};

export const WithoutImage: Story = {
	args: { items: items.map((item) => ({ ...item, image: undefined })) },
};
