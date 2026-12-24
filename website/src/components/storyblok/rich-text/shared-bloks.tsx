'use client';

import { IframeEmbedBlock } from '@/components/content-blocks/iframe-embed';
import { LottieBlock } from '@/components/content-blocks/lottie';
import { ActionButtonBlock } from '@/components/storyblok/journal/rich-text/action-button';
import { BannerSectionBlock } from '@/components/storyblok/journal/rich-text/banner-section';
import { EmbeddedVideoPlayer } from '@/components/storyblok/journal/rich-text/embedded-video';
import { TableBlock } from '@/components/storyblok/journal/rich-text/table';
import { isRichTextBlok, type RichTextBlok } from '@/components/storyblok/rich-text/shared-resolvers';
import type {
	ActionButton,
	BannerSection,
	EmbeddedVideo,
	IframeEmbed,
	Lottie,
	MuxVideo,
	Table,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { normalizeMuxPlaybackId } from '@/lib/utils/url-video-parser';

type TableOverrides = Partial<Pick<Table, 'layout' | 'background'>>;

/** Renders the blocks that every rich text supports. Returns undefined for any other block. */
export const renderSharedBlok = (blok: RichTextBlok, tableOverrides?: TableOverrides) => {
	if (isRichTextBlok<Lottie>(blok, 'lottie')) {
		return <LottieBlock blok={blok} />;
	}
	if (isRichTextBlok<ActionButton>(blok, 'actionButton')) {
		return <ActionButtonBlock {...blok} />;
	}
	if (isRichTextBlok<BannerSection>(blok, 'bannerSection')) {
		return <BannerSectionBlock {...blok} />;
	}
	if (isRichTextBlok<EmbeddedVideo>(blok, 'embeddedVideo')) {
		return <EmbeddedVideoPlayer {...blok} />;
	}
	if (isRichTextBlok<MuxVideo>(blok, 'muxVideo')) {
		const playbackId = normalizeMuxPlaybackId(blok.playbackId ?? '');

		return playbackId ? <EmbeddedVideoPlayer component="embeddedVideo" _uid={blok._uid} muxPlaybackId={playbackId} /> : null;
	}
	if (isRichTextBlok<IframeEmbed>(blok, 'iframeEmbed')) {
		return (
			<div className="my-8">
				<IframeEmbedBlock blok={blok} />
			</div>
		);
	}
	if (isRichTextBlok<Table>(blok, 'table')) {
		return blok.table?.tbody?.length ? (
			<div className="my-8">
				<TableBlock {...blok} {...tableOverrides} />
			</div>
		) : null;
	}

	return undefined;
};
