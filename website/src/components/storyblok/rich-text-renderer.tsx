'use client';

import { LottieBlock } from '@/components/content-blocks/lottie';
import {
	createSubheadingResolver,
	isRichTextBlok,
	renderRichText,
	storyblokRichTextMarkResolvers,
	storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
import type { Lottie } from '@/generated/storyblok/types/109655/storyblok-components';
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

			return isRichTextBlok<Lottie>(blok, 'lottie') ? <LottieBlock blok={blok} /> : null;
		},
	});
