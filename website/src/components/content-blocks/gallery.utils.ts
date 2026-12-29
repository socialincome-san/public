import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import { formatStoryblokUrl, getDimensionsFromStoryblokImageUrl } from '@/lib/storyblok/storyblok-utils';
import type { useTranslations } from 'next-intl';

type CommonTranslator = ReturnType<typeof useTranslations<'website-common'>>;

const IMAGE_FILE = /\.(avif|gif|jpe?g|png|svg|webp)$/i;

// The field also takes other files, which would show as broken photos
const isImage = (asset: StoryblokAsset): asset is StoryblokAsset & { filename: string } =>
	Boolean(asset.filename && IMAGE_FILE.test(asset.filename));

/** The photos of a gallery for the viewer, with a thumbnail cropped to the given size around the focus point. */
export const toGalleryPhotos = (
	assets: StoryblokAsset[],
	thumbnail: { width: number; height: number },
	t: CommonTranslator,
	limit?: number,
) => {
	const images = assets.filter(isImage).slice(0, limit);

	return images.map((asset, index) => {
		const position = { index: index + 1, total: images.length };
		const { width, height } = getDimensionsFromStoryblokImageUrl(asset.filename);
		const alt = asset.alt?.trim();

		return {
			id: `${asset.id}-${index}`,
			src: formatStoryblokUrl(asset.filename, thumbnail.width, thumbnail.height, asset.focus),
			detailSrc: asset.filename,
			aspectRatio: width && height ? width / height : undefined,
			...(alt
				? { alt, openLabel: t('photo-gallery.open', { ...position, alt }) }
				: { alt: t('photo-gallery.photo', position), openLabel: t('photo-gallery.open-without-alt', position) }),
		};
	});
};
