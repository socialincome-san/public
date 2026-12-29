'use client';

import type { ServerBloks } from '@/components/storyblok/rich-text/rich-text.types';
import { renderSharedBlok } from '@/components/storyblok/rich-text/shared-bloks';
import {
	createSubheadingResolver,
	renderRichText,
	storyblokRichTextMarkResolvers,
	storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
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
			// The wide layout is made for the text column of an article. The dark text of a table needs a light background.
			const sharedBlok = renderSharedBlok(
				{ ...props, component },
				{ layout: '', ...(onDarkSurface && { background: 'white' }) },
			);
			if (sharedBlok !== undefined) {
				return sharedBlok;
			}

			return typeof props._uid === 'string' ? (serverBloks[props._uid] ?? null) : null;
		},
	});
