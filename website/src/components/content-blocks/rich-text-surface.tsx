import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { Card } from '@socialincome/design-system/data-display/card/card';

type Background = Text['background'];

type Props = {
	content: StoryblokRichtext;
	background?: Background;
};

export const isCardBackground = (background: Background) => background === 'white' || background === 'darkBlue';

export const RichTextSurface = ({ content, background }: Props) => {
	const text = <RichTextRenderer richTextDocument={content} />;

	if (!isCardBackground(background)) {
		return text;
	}

	return (
		<Card surface={background === 'darkBlue' ? 'primary' : 'default'} elevation="flat" fullHeight>
			<div className="[&>*:first-child]:mt-0 [&>*:last-child]:mb-0">{text}</div>
		</Card>
	);
};
