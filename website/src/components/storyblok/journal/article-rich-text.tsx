'use client';

import { TextBlock } from '@/components/content-blocks/text';
import { ThreeColumnTextBlock } from '@/components/content-blocks/three-column-text';
import { TwoColumnTextBlock } from '@/components/content-blocks/two-column-text';
import { NewsletterSignup } from '@/components/newsletter/newsletter-signup';
import { ImageWithCaption } from '@/components/storyblok/journal/rich-text/image-with-caption';
import { QuotedText } from '@/components/storyblok/journal/rich-text/quoted-text';
import { ReferencesGroupBlock } from '@/components/storyblok/journal/rich-text/references-group';
import {
	footnoteRichTextMarkResolvers,
	footnoteRichTextNodeResolvers,
	journalRichTextMarkResolvers as storyblokRichTextMarkResolvers,
	journalRichTextNodeResolvers as storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/journal-resolvers';
import type { ServerBloks } from '@/components/storyblok/rich-text/rich-text.types';
import { renderSharedBlok } from '@/components/storyblok/rich-text/shared-bloks';
import { isRichTextBlok, renderRichText } from '@/components/storyblok/rich-text/shared-resolvers';
import type {
	ImageWithCaption as ImageWithCaptionBlok,
	QuotedText as QuotedTextBlok,
	ReferencesGroup,
	Text,
	ThreeColumnText,
	TwoColumnText,
} from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { ReactNode } from 'react';

type StoryblokBlockProps = Record<string, unknown>;

type Props = {
	document: StoryblokRichTextDoc;
	lang: WebsiteLanguage;
	donationForm: ReactNode;
	serverBloks?: ServerBloks;
	variant?: 'article' | 'footnotes';
};

export const ArticleRichText = ({ document, lang, donationForm, serverBloks = {}, variant = 'article' }: Props) => {
	const isFootnotes = variant === 'footnotes';
	const serverBlok = ({ _uid }: StoryblokBlockProps) => (typeof _uid === 'string' ? (serverBloks[_uid] ?? null) : null);

	return renderRichText(document, {
		markResolvers: isFootnotes ? footnoteRichTextMarkResolvers : storyblokRichTextMarkResolvers,
		nodeResolvers: isFootnotes ? footnoteRichTextNodeResolvers : storyblokRichTextNodeResolvers,
		defaultBlokResolver: (component, props) => {
			const blok = { ...props, component };
			const sharedBlok = renderSharedBlok(blok);
			if (sharedBlok !== undefined) {
				return sharedBlok;
			}
			if (isRichTextBlok<QuotedTextBlok>(blok, 'quotedText')) {
				return <QuotedText {...blok} />;
			}
			if (isRichTextBlok<ImageWithCaptionBlok>(blok, 'imageWithCaption')) {
				return <ImageWithCaption {...blok} />;
			}
			if (isRichTextBlok<ReferencesGroup>(blok, 'referencesGroup')) {
				return <ReferencesGroupBlock {...blok} lang={lang} />;
			}
			if (isRichTextBlok<Text>(blok, 'text')) {
				return <TextBlock blok={blok} placement="article" serverBloks={serverBloks} />;
			}
			if (isRichTextBlok<TwoColumnText>(blok, 'twoColumnText')) {
				return <TwoColumnTextBlock blok={blok} placement="article" />;
			}
			if (isRichTextBlok<ThreeColumnText>(blok, 'threeColumnText')) {
				return <ThreeColumnTextBlock blok={blok} placement="article" />;
			}
			switch (component) {
				case 'newsletterSignup':
					return <NewsletterSignup lang={lang} />;
				case 'campaignDonate':
					return <div className="my-10">{donationForm}</div>;
				case 'africaMap':
				case 'countryReadiness':
				case 'downloads':
				case 'galleryBlock':
				case 'peoplePill':
				case 'selectionFunnel':
				case 'journalTeasers':
					return serverBlok(props);
				default:
					return null;
			}
		},
	});
};
