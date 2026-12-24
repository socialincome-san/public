import { BlockButton, hasBlockButton } from '@/components/content-blocks/block-button';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { ExplainerVideoTrigger } from '@/components/explainer-video/explainer-video-trigger';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { PageIntro } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { isRichTextDoc, storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { VimeoVideoMatchAndExtract } from '@/lib/utils/url-video-parser';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro as PageIntroView } from '@socialincome/design-system/layout/page-intro/page-intro';
import { storyblokEditable } from '@storyblok/react';

type Props = {
	blok: PageIntro;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

const vimeoMatcher = new VimeoVideoMatchAndExtract();

const buttonVariants = {
	link: 'link',
	primary: 'default',
	secondary: 'secondary',
	outline: 'outline',
} as const;

// Pages saved before the field became rich text still hold a plain string
const getDescription = (description: PageIntro['description']) => {
	if (!description || !storyblokRichtextToPlainText(description)) {
		return undefined;
	}

	return isRichTextDoc(description) ? (
		<RichTextRenderer richTextDocument={description} headings="subheadings" />
	) : (
		description
	);
};

export const PageIntroBlock = ({ blok, lang, currency }: Props) => {
	const button = blok.button?.[0];
	const buttonNode = hasBlockButton(button, blok.buttonAction, lang, currency) ? (
		<BlockButton
			button={button}
			action={blok.buttonAction}
			variant={blok.buttonStyle ? buttonVariants[blok.buttonStyle] : 'default'}
			lang={lang}
			currency={currency}
		/>
	) : null;
	const secondButton = blok.secondButton?.[0];
	const secondButtonNode = hasBlockButton(secondButton, undefined, lang, currency) ? (
		<BlockButton
			button={secondButton}
			action={undefined}
			variant={blok.secondButtonStyle ? buttonVariants[blok.secondButtonStyle] : 'link'}
			lang={lang}
			currency={currency}
		/>
	) : null;
	const videoLabel = blok.videoLabel?.trim();
	const videoUrl = blok.videoLink ? resolveStoryblokLink(blok.videoLink, lang, currency) : null;
	const videoEmbedUrl = videoUrl ? vimeoMatcher.parseUrl(videoUrl) : null;
	const videoNode =
		videoLabel && videoEmbedUrl ? (
			<ExplainerVideoTrigger
				layout="inline"
				label={videoLabel}
				embedUrl={videoEmbedUrl}
				thumbnailSrc={blok.videoThumbnail?.filename ?? undefined}
				thumbnailAlt={blok.videoThumbnail?.alt ?? undefined}
				dialogTitle={videoLabel}
			/>
		) : null;

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<PageIntroView
				variant="landing"
				title={blok.title?.trim() ? <StoryblokMarkdown>{blok.title}</StoryblokMarkdown> : undefined}
				description={getDescription(blok.description)}
				illustrationSrc={blok.image?.filename ?? undefined}
				actions={
					buttonNode || secondButtonNode || videoNode ? (
						<>
							{buttonNode}
							{secondButtonNode}
							{videoNode}
						</>
					) : undefined
				}
				actionsPosition={blok.buttonPosition === 'right' ? 'beside' : 'below'}
			/>
		</BlockWrapper>
	);
};
