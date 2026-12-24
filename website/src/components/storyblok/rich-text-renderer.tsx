'use client';

import { LottieBlock } from '@/components/content-blocks/lottie';
import { EmbeddedVideoPlayer } from '@/components/storyblok/journal/rich-text/embedded-video';
import {
	createSubheadingResolver,
	isRichTextBlok,
	renderRichText,
	storyblokRichTextMarkResolvers,
	storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
import type { EmbeddedVideo, Lottie } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { NODE_HEADING } from 'storyblok-rich-text-react-renderer';

type RichTextRendererProps = {
	richTextDocument: StoryblokRichtext;
	// 'subheadings' for a text right below a page title
	headings?: 'sections' | 'subheadings';
};

export const RichTextRenderer = ({ richTextDocument, headings = 'sections' }: RichTextRendererProps) =>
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
			if (isRichTextBlok<EmbeddedVideo>(blok, 'embeddedVideo')) {
				return <EmbeddedVideoPlayer {...blok} />;
			}

			return null;
		},
	});
