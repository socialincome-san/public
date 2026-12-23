import { ContentImage } from '@/components/content-blocks/content-image';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset, StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { Card } from '@socialincome/design-system/data-display/card/card';
import type { ReactNode } from 'react';

type Background = Text['background'];

type SurfaceProps = {
	background?: Background;
	children: ReactNode;
};

type RichTextSurfaceProps = {
	content?: StoryblokRichtext;
	background?: Background;
	// Shown above the text
	image?: StoryblokAsset;
	// Drops the outer margins of the text, as in a card. For text that lines up with an image or sits in a shared card.
	trimmed?: boolean;
};

export const isCardBackground = (background: Background) => background === 'white' || background === 'darkBlue';

export const Surface = ({ background, children }: SurfaceProps) =>
	isCardBackground(background) ? (
		<Card surface={background === 'darkBlue' ? 'primary' : 'default'} elevation="flat" fullHeight>
			{children}
		</Card>
	) : (
		children
	);

export const RichTextSurface = ({ content, background, image, trimmed }: RichTextSurfaceProps) => {
	const text = content && <RichTextRenderer richTextDocument={content} />;
	const trimmedText = text && <div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{text}</div>;

	if (image?.filename) {
		return (
			<Surface background={background}>
				<div className="flex flex-col gap-6">
					<ContentImage image={image} />
					{trimmedText}
				</div>
			</Surface>
		);
	}

	return <Surface background={background}>{trimmed || isCardBackground(background) ? trimmedText : text}</Surface>;
};
