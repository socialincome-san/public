'use client';

import { IframeEmbedBlock } from '@/components/content-blocks/iframe-embed';
import { LottieBlock } from '@/components/content-blocks/lottie';
import { ActionButtonBlock } from '@/components/storyblok/journal/rich-text/action-button';
import { BannerSectionBlock } from '@/components/storyblok/journal/rich-text/banner-section';
import { EmbeddedVideoPlayer } from '@/components/storyblok/journal/rich-text/embedded-video';
import { TableBlock } from '@/components/storyblok/journal/rich-text/table';
import type { ServerBloks } from '@/components/storyblok/rich-text/rich-text.types';
import {
	createSubheadingResolver,
	isRichTextBlok,
	renderRichText,
	storyblokRichTextMarkResolvers,
	storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
import type {
	ActionButton,
	BannerSection,
	EmbeddedVideo,
	IframeEmbed,
	Lottie,
	MuxVideo,
	Table,
} from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { NODE_HEADING } from 'storyblok-rich-text-react-renderer';

type RichTextRendererProps = {
	richTextDocument: StoryblokRichtext;
	// 'subheadings' for a text right below a page title
	headings?: 'sections' | 'subheadings';
	serverBloks?: ServerBloks;
	onDarkSurface?: boolean;
};

export const RichTextRenderer = ({
	richTextDocument,
	headings = 'sections',
	serverBloks = {},
	onDarkSurface = false,
}: RichTextRendererProps) =>
	renderRichText(richTextDocument, {
		markResolvers: storyblokRichTextMarkResolvers,
		nodeResolvers:
			headings === 'subheadings'
				? { ...storyblokRichTextNodeResolvers, [NODE_HEADING]: createSubheadingResolver(richTextDocument) }
				: storyblokRichTextNodeResolvers,
		defaultBlokResolver: (component, props) => {
			const blok = { ...props, component };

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
				return <EmbeddedVideoPlayer component="embeddedVideo" _uid={blok._uid} muxPlaybackId={blok.playbackId} />;
			}
			if (isRichTextBlok<IframeEmbed>(blok, 'iframeEmbed')) {
				return (
					<div className="my-8">
						<IframeEmbedBlock blok={blok} />
					</div>
				);
			}
			if (isRichTextBlok<Table>(blok, 'table')) {
				if (!blok.table?.tbody?.length) {
					return null;
				}

				return (
					<div className="my-8">
						{/* The wide layout is made for the text column of an article. The dark text of a table needs a light
						    background. */}
						<TableBlock {...blok} layout="" background={onDarkSurface ? 'white' : blok.background} />
					</div>
				);
			}

			return typeof props._uid === 'string' ? (serverBloks[props._uid] ?? null) : null;
		},
	});
