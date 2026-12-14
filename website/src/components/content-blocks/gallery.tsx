import { blockMargins } from '@/components/content-blocks/block-margins';
import type { GalleryBlock as GalleryBlok } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { formatStoryblokUrl, getDimensionsFromStoryblokImageUrl } from '@/lib/storyblok/storyblok-utils';
import { getGalleriesByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { MAX_GALLERY_PHOTOS } from '@socialincome/design-system/data-display/photo-gallery/gallery-layout';
import { PhotoGallery } from '@socialincome/design-system/data-display/photo-gallery/photo-gallery';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: GalleryBlok;
	lang: WebsiteLanguage;
	// On a page the block has margins of its own, in a journal article those of the text around it
	placement?: 'page' | 'article';
};

// The size of a photo in the pile
const CARD_WIDTH = 300;
const CARD_HEIGHT = 206;

const IMAGE_FILE = /\.(avif|gif|jpe?g|png|svg|webp)$/i;

// The field also takes other files, which would show as broken photos
const isImage = (asset: StoryblokAsset): asset is StoryblokAsset & { filename: string } =>
	Boolean(asset.filename && IMAGE_FILE.test(asset.filename));

// Pages resolve the relation; a block inside rich text only carries the uuid of its gallery
const loadGallery = async (gallery: GalleryBlok['gallery'], lang: WebsiteLanguage) => {
	if (typeof gallery !== 'string') {
		return gallery;
	}
	const result = await getGalleriesByUuidsAction({ language: lang, values: [gallery] });

	return result.success ? result.data.at(0) : undefined;
};

export const GalleryBlock = async ({ blok, lang, placement = 'page' }: Props) => {
	const [gallery, t] = await Promise.all([loadGallery(blok.gallery, lang), getTranslations('website-common')]);
	const assets = (gallery?.content.photos ?? []).filter(isImage).slice(0, MAX_GALLERY_PHOTOS);
	if (!gallery || assets.length === 0) {
		return null;
	}

	const photos = assets.map((asset, index) => {
		const position = { index: index + 1, total: assets.length };
		const { width, height } = getDimensionsFromStoryblokImageUrl(asset.filename);
		const alt = asset.alt?.trim();

		return {
			id: `${asset.id}-${index}`,
			src: formatStoryblokUrl(asset.filename, CARD_WIDTH, CARD_HEIGHT, asset.focus),
			detailSrc: asset.filename,
			aspectRatio: width && height ? width / height : undefined,
			...(alt
				? { alt, openLabel: t('photo-gallery.open', { ...position, alt }) }
				: { alt: t('photo-gallery.photo', position), openLabel: t('photo-gallery.open-without-alt', position) }),
		};
	});
	const photoGallery = (
		<PhotoGallery
			seed={String(gallery.id)}
			title={gallery.content.title || gallery.name}
			photos={photos}
			pile={blok.pile === 'stacked' ? 'stacked' : 'spread'}
			hideTitle={blok.hideTitle}
			labels={{
				close: t('photo-gallery.close'),
				previous: t('photo-gallery.previous'),
				next: t('photo-gallery.next'),
			}}
		/>
	);

	if (placement === 'article') {
		// No transform or position here: either would keep the scattered photos from lying over the rest of the article
		return (
			<div className="not-prose my-8" {...storyblokEditable(blok)}>
				{photoGallery}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{photoGallery}
		</BlockWrapper>
	);
};
