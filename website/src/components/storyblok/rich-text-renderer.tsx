'use client';

import { LottieBlock } from '@/components/content-blocks/lottie';
import {
	isRichTextBlok,
	renderRichText,
	storyblokRichTextBasicNodeResolvers,
	storyblokRichTextMarkResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
import type { Lottie } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';

type RichTextRendererProps = {
	richTextDocument: StoryblokRichtext;
};

export const RichTextRenderer = ({ richTextDocument }: RichTextRendererProps) =>
	renderRichText(richTextDocument, {
		markResolvers: storyblokRichTextMarkResolvers,
		nodeResolvers: storyblokRichTextBasicNodeResolvers,
		defaultBlokResolver: (component, props) => {
			const blok = { ...props, component };

			return isRichTextBlok<Lottie>(blok, 'lottie') ? <LottieBlock blok={blok} /> : null;
		},
	});
