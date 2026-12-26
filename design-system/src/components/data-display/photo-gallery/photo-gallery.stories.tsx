import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { PhotoGallery } from './photo-gallery';

const sources = [
	{ src: '/assets/storybook/market-sierra-leone.jpg', alt: 'Market stalls in Sierra Leone' },
	{ src: '/assets/storybook/timeline-recipient.webp', alt: 'A recipient in front of her shop' },
	{ src: '/assets/storybook/timeline-donor.webp', alt: 'A donor at her desk' },
	{ src: '/assets/storybook/timeline-decide.webp', alt: 'A recipient counting her income' },
];

const photos = (count: number) =>
	Array.from({ length: count }, (_, index) => {
		const { src, alt } = sources[index % sources.length];

		return { id: String(index), src, alt, openLabel: `Open photo ${index + 1} of ${count}: ${alt}` };
	});

// As wide and high as the files are, so the detail view shows each of them whole
const shapes = [
	{ src: '/assets/storybook/gallery-panorama.jpg', alt: 'A wide view of a market', width: 1200, height: 400 },
	{ src: '/assets/storybook/gallery-portrait.jpg', alt: 'Two women carrying goods', width: 600, height: 800 },
	{ src: '/assets/storybook/market-sierra-leone.jpg', alt: 'Market stalls in Sierra Leone', width: 1600, height: 1067 },
];

const meta = {
	title: 'Data Display/Photo Gallery',
	component: PhotoGallery,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'Photos lying in a pile with a title as caption, which `hideTitle` keeps for screen readers only: fanned out, so a part of every photo shows, or `stacked` almost on top of each other. Hovering the pile, or tapping it on a touch screen, scatters the photos; every scatter looks different. A click on a photo opens the detail view: full screen from tablet size up, with all photos in a row at one height, and in a bottom sheet on phones, with the photos below each other at full width. Bars show which photo is the current one and lead to the others. A gallery shows at most 18 photos. The gallery takes the room of the pile and its title; scattered photos lie over the content above and below, and nothing moves.',
			},
		},
	},
	args: {
		seed: 'gallery-1',
		title: 'Field visit, Kenema',
		photos: photos(8),
		labels: { close: 'Close', previous: 'Previous photo', next: 'Next photo' },
	},
} satisfies Meta<typeof PhotoGallery>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Stacked: Story = {
	args: { pile: 'stacked' },
};

export const WithoutTitle: Story = {
	args: { hideTitle: true },
};

export const ThreePhotos: Story = {
	args: { seed: 'gallery-2', photos: photos(3) },
};

export const EighteenPhotos: Story = {
	args: { seed: 'gallery-3', photos: photos(18) },
};

export const SinglePhoto: Story = {
	args: { photos: photos(1) },
};

export const PanoramaAndPortrait: Story = {
	args: {
		seed: 'gallery-4',
		photos: shapes.map(({ src, alt, width, height }, index) => ({
			id: String(index),
			src,
			alt,
			openLabel: `Open photo ${index + 1} of ${shapes.length}: ${alt}`,
			aspectRatio: width / height,
		})),
	},
};
