import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import { getScaledDimensions } from '@/lib/storyblok/storyblok-utils';
import { RoundedImage } from '@socialincome/design-system/data-display/rounded-image/rounded-image';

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

	const alt = image.alt ?? '';

	if (isSvgAsset(filename, image.content_type)) {
		return (
			<RoundedImage src={filename} alt={alt} width={image.width ?? undefined} height={image.height ?? undefined} vector />
		);
	}

	const dimensions = getScaledDimensions(filename, IMAGE_MAX_WIDTH) ?? {
		width: image.width ?? IMAGE_MAX_WIDTH,
		height: image.height ?? IMAGE_MAX_WIDTH,
	};

	return <RoundedImage src={filename} alt={alt} {...dimensions} />;
};
