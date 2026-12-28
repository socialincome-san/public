import { blockMargins } from '@/components/content-blocks/block-margins';
import { toGalleryPhotos } from '@/components/content-blocks/gallery.utils';
import type { GalleryBlock as GalleryBlok } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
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
	const photos = toGalleryPhotos(
		gallery?.content.photos ?? [],
		{ width: CARD_WIDTH, height: CARD_HEIGHT },
		t,
		MAX_GALLERY_PHOTOS,
	);
	if (!gallery || photos.length === 0) {
		return null;
	}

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
