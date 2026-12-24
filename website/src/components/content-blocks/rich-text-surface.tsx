import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { ServerBloks } from '@/components/storyblok/rich-text/rich-text.types';
import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { Card } from '@socialincome/design-system/data-display/card/card';

type Background = Text['background'];

type Props = {
	content: StoryblokRichtext;
	background?: Background;
	serverBloks?: ServerBloks;
};

export const isCardBackground = (background: Background) => background === 'white' || background === 'darkBlue';

export const RichTextSurface = ({ content, background, serverBloks }: Props) => {
	const text = (
		<RichTextRenderer richTextDocument={content} serverBloks={serverBloks} onDarkSurface={background === 'darkBlue'} />
	);

	if (!isCardBackground(background)) {
		return text;
	}

	return (
		<Card surface={background === 'darkBlue' ? 'primary' : 'default'} elevation="flat" fullHeight>
			<div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{text}</div>
		</Card>
	);
};
