'use client';

import { IframeEmbedBlock } from '@/components/content-blocks/iframe-embed';
import { LottieBlock } from '@/components/content-blocks/lottie';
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
import type { IframeEmbed, Lottie } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { ComponentProps, ReactElement, ReactNode } from 'react';
import { render, type StoryblokRichtext } from 'storyblok-rich-text-react-renderer';

type StoryblokBlockProps = Record<string, unknown>;

type Props = {
	document: StoryblokRichtext;
	lang: WebsiteLanguage;
	donationForm: ReactNode;
	// Blocks that load data on the server (maps, the selection funnel) come in already rendered, by the `_uid` of
	// their block
	serverBlocks?: Partial<Record<string, ReactElement>>;
	variant?: 'article' | 'footnotes';
};

export const ArticleRichText = ({ document, lang, donationForm, serverBlocks = {}, variant = 'article' }: Props) => {
	const isFootnotes = variant === 'footnotes';
	const renderServerBlock = ({ _uid }: StoryblokBlockProps) =>
		typeof _uid === 'string' ? (serverBlocks[_uid] ?? null) : null;

	return render(document, {
		markResolvers: isFootnotes ? footnoteRichTextMarkResolvers : storyblokRichTextMarkResolvers,
		nodeResolvers: isFootnotes ? footnoteRichTextNodeResolvers : storyblokRichTextNodeResolvers,
		blokResolvers: {
			quotedText: (props: StoryblokBlockProps) => <QuotedText {...(props as ComponentProps<typeof QuotedText>)} />,
			bannerSection: (props: StoryblokBlockProps) => (
				<BannerSectionBlock {...(props as ComponentProps<typeof BannerSectionBlock>)} />
			),
			imageWithCaption: (props: StoryblokBlockProps) => (
				<ImageWithCaption {...(props as ComponentProps<typeof ImageWithCaption>)} />
			),
			embeddedVideo: (props: StoryblokBlockProps) => (
				<EmbeddedVideoPlayer {...(props as ComponentProps<typeof EmbeddedVideoPlayer>)} />
			),
			referencesGroup: (props: StoryblokBlockProps) => (
				<ReferencesGroupBlock {...(props as ComponentProps<typeof ReferencesGroupBlock>)} lang={lang} />
			),
			actionButton: (props: StoryblokBlockProps) => (
				<ActionButtonBlock {...(props as ComponentProps<typeof ActionButtonBlock>)} />
			),
			table: (props: StoryblokBlockProps) => <TableBlock {...(props as ComponentProps<typeof TableBlock>)} />,
			lottie: (props: StoryblokBlockProps) => <LottieBlock blok={props as Lottie} />,
			iframeEmbed: (props: StoryblokBlockProps) => (
				<div className="my-8">
					<IframeEmbedBlock blok={props as IframeEmbed} />
				</div>
			),
			newsletterSignup: () => <NewsletterSignup lang={lang} />,
			campaignDonate: () => <div className="my-10">{donationForm}</div>,
			africaMap: renderServerBlock,
			selectionFunnel: renderServerBlock,
		},
	}) as ReactNode;
};
