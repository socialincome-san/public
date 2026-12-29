'use client';

import { IframeEmbedBlock } from '@/components/content-blocks/iframe-embed';
import { LottieBlock } from '@/components/content-blocks/lottie';
import { TextBlock } from '@/components/content-blocks/text';
import { ThreeColumnTextBlock } from '@/components/content-blocks/three-column-text';
import { TwoColumnTextBlock } from '@/components/content-blocks/two-column-text';
import { NewsletterSignup } from '@/components/newsletter/newsletter-signup';
import { ActionButtonBlock } from '@/components/storyblok/journal/rich-text/action-button';
import { BannerSectionBlock } from '@/components/storyblok/journal/rich-text/banner-section';
import { EmbeddedVideoPlayer } from '@/components/storyblok/journal/rich-text/embedded-video';
import { ImageWithCaption } from '@/components/storyblok/journal/rich-text/image-with-caption';
import { QuotedText } from '@/components/storyblok/journal/rich-text/quoted-text';
import { ReferencesGroupBlock } from '@/components/storyblok/journal/rich-text/references-group';
import { TableBlock } from '@/components/storyblok/journal/rich-text/table';
import {
	footnoteRichTextMarkResolvers,
	footnoteRichTextNodeResolvers,
	journalRichTextMarkResolvers as storyblokRichTextMarkResolvers,
	journalRichTextNodeResolvers as storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/journal-resolvers';
import { isRichTextBlok, renderRichText } from '@/components/storyblok/rich-text/shared-resolvers';
import type {
	ActionButton,
	BannerSection,
	EmbeddedVideo,
	IframeEmbed,
	ImageWithCaption as ImageWithCaptionBlok,
	Lottie,
	QuotedText as QuotedTextBlok,
	ReferencesGroup,
	Table,
	Text,
	ThreeColumnText,
	TwoColumnText,
} from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { ReactElement, ReactNode } from 'react';

type StoryblokBlockProps = Record<string, unknown>;

type Props = {
	document: StoryblokRichTextDoc;
	lang: WebsiteLanguage;
	donationForm: ReactNode;
	// Blocks that load data on the server come in already rendered, by the `_uid` of their block
	serverBloks?: Partial<Record<string, ReactElement>>;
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
			if (isRichTextBlok<QuotedTextBlok>(blok, 'quotedText')) {
				return <QuotedText {...blok} />;
			}
			if (isRichTextBlok<BannerSection>(blok, 'bannerSection')) {
				return <BannerSectionBlock {...blok} />;
			}
			if (isRichTextBlok<ImageWithCaptionBlok>(blok, 'imageWithCaption')) {
				return <ImageWithCaption {...blok} />;
			}
			if (isRichTextBlok<EmbeddedVideo>(blok, 'embeddedVideo')) {
				return <EmbeddedVideoPlayer {...blok} />;
			}
			if (isRichTextBlok<ReferencesGroup>(blok, 'referencesGroup')) {
				return <ReferencesGroupBlock {...blok} lang={lang} />;
			}
			if (isRichTextBlok<ActionButton>(blok, 'actionButton')) {
				return <ActionButtonBlock {...blok} />;
			}
			if (isRichTextBlok<Table>(blok, 'table')) {
				if (!blok.table?.tbody?.length) {
					return null;
				}

				return (
					<div className="my-8">
						<TableBlock {...blok} />
					</div>
				);
			}
			if (isRichTextBlok<Lottie>(blok, 'lottie')) {
				return <LottieBlock blok={blok} />;
			}
			if (isRichTextBlok<IframeEmbed>(blok, 'iframeEmbed')) {
				return (
					<div className="my-8">
						<IframeEmbedBlock blok={blok} />
					</div>
				);
			}
			if (isRichTextBlok<Text>(blok, 'text')) {
				return <TextBlock blok={blok} placement="article" />;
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
					// `not-prose` keeps the article's heading, link and text styles off the form
					return <div className="not-prose my-10">{donationForm}</div>;
				case 'africaMap':
				case 'countryReadiness':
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
