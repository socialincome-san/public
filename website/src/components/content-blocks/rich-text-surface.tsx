import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { Card } from '@socialincome/design-system/data-display/card/card';
import type { ReactNode } from 'react';

type Background = Text['background'];

type SurfaceProps = {
	background?: Background;
	children: ReactNode;
};

type RichTextSurfaceProps = {
	content: StoryblokRichtext;
	background?: Background;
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

export const RichTextSurface = ({ content, background }: RichTextSurfaceProps) => {
	const text = <RichTextRenderer richTextDocument={content} />;

	if (!isCardBackground(background)) {
		return text;
	}

	return (
		<Surface background={background}>
			<div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{text}</div>
		</Surface>
	);
};
