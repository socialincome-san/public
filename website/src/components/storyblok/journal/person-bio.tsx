'use client';

import { RichTextLink } from '@/components/storyblok/rich-text/rich-text-link';
import type { RichTextLinkProps } from '@/components/storyblok/rich-text/rich-text.types';
import { renderRichText } from '@/components/storyblok/rich-text/shared-resolvers';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import type { ReactNode } from 'react';
import {
	MARK_ANCHOR,
	MARK_CODE,
	MARK_HIGHLIGHT,
	MARK_LINK,
	MARK_STRIKE,
	MARK_STYLED,
	MARK_SUBSCRIPT,
	MARK_SUPERSCRIPT,
	MARK_TEXT_STYLE,
	MARK_UNDERLINE,
	NODE_CODEBLOCK,
	NODE_HEADING,
	NODE_HR,
	NODE_IMAGE,
	NODE_LI,
	NODE_OL,
	NODE_PARAGRAPH,
	NODE_QUOTE,
	NODE_TABLE,
	NODE_UL,
} from 'storyblok-rich-text-react-renderer';

type Props = {
	label: string;
	bio?: StoryblokRichTextDoc;
	// Shown below the bio, or on its own when there is no bio
	footer?: ReactNode;
};

const asPlainText = (children: ReactNode) => <>{children}</>;
const asParagraph = (children: ReactNode) => <p>{children}</p>;
const omit = () => null;

// The editor offers bold, italic and links. Anything else pasted in reads as plain lead text, so a bio never brings
// its own headings, lists or colors into the page
export const PersonBio = ({ label, bio, footer }: Props) => {
	if (!bio) {
		return footer ?? null;
	}

	return (
		<LeadSection label={label} footer={footer}>
			{renderRichText(bio, {
				markResolvers: {
					[MARK_LINK]: (children: ReactNode, props: RichTextLinkProps) => (
						<RichTextLink {...props} variant="plain">
							{children}
						</RichTextLink>
					),
					[MARK_ANCHOR]: asPlainText,
					[MARK_CODE]: asPlainText,
					[MARK_HIGHLIGHT]: asPlainText,
					[MARK_STRIKE]: asPlainText,
					[MARK_STYLED]: asPlainText,
					[MARK_SUBSCRIPT]: asPlainText,
					[MARK_SUPERSCRIPT]: asPlainText,
					[MARK_TEXT_STYLE]: asPlainText,
					[MARK_UNDERLINE]: asPlainText,
				},
				nodeResolvers: {
					[NODE_PARAGRAPH]: asParagraph,
					[NODE_HEADING]: asParagraph,
					[NODE_CODEBLOCK]: asParagraph,
					[NODE_QUOTE]: asPlainText,
					[NODE_UL]: asPlainText,
					[NODE_OL]: asPlainText,
					[NODE_LI]: asPlainText,
					[NODE_TABLE]: omit,
					[NODE_IMAGE]: omit,
					[NODE_HR]: omit,
				},
				defaultBlokResolver: omit,
			})}
		</LeadSection>
	);
};
