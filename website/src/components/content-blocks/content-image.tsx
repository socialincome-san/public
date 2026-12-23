import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import { getScaledDimensions } from '@/lib/storyblok/storyblok-utils';
import NextImage from 'next/image';

type Props = {
	image: StoryblokAsset;
};

const IMAGE_MAX_WIDTH = 600;

const isSvgAsset = (filename: string, contentType?: string) => {
	const pathWithoutQuery = filename.split('?')[0] ?? '';

	return contentType === 'image/svg+xml' || pathWithoutQuery.toLowerCase().endsWith('.svg');
};

export const ContentImage = ({ image }: Props) => {
	const { filename } = image;

	if (!filename) {
		return null;
	}

	if (isSvgAsset(filename, image.content_type)) {
		// SVGs bypass the Storyblok raster loader to stay vector
		return (
			<img
				src={filename}
				alt={image.alt ?? ''}
				width={image.width ?? undefined}
				height={image.height ?? undefined}
				className="h-auto w-full rounded-2xl"
			/>
		);
	}

	const dimensions = getScaledDimensions(filename, IMAGE_MAX_WIDTH) ?? {
		width: image.width ?? IMAGE_MAX_WIDTH,
		height: image.height ?? IMAGE_MAX_WIDTH,
	};

	return (
		<NextImage
			src={filename}
			alt={image.alt ?? ''}
			width={dimensions.width}
			height={dimensions.height}
			className="h-auto w-full rounded-2xl"
		/>
	);
};
