'use client';

import { isCardBackground, RichTextSurface } from '@/components/content-blocks/rich-text-surface';
import { TwoColumnLayout } from '@/components/content-blocks/two-column-layout';
import type { TwoColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';

type Props = {
	leftText?: StoryblokRichtext;
	rightText?: StoryblokRichtext;
	columnRatio?: TwoColumnText['columnRatio'];
	leftBackground?: TwoColumnText['leftBackground'];
	rightBackground?: TwoColumnText['rightBackground'];
};

export const TwoColumnTextContent = ({ leftText, rightText, columnRatio, leftBackground, rightBackground }: Props) => {
	if (!leftText && !rightText) {
		return null;
	}

	return (
		<TwoColumnLayout
			leftColumn={leftText && <RichTextSurface content={leftText} background={leftBackground} />}
			rightColumn={rightText && <RichTextSurface content={rightText} background={rightBackground} />}
			columnRatio={columnRatio}
			content={isCardBackground(leftBackground) || isCardBackground(rightBackground) ? 'cards' : 'text'}
		/>
	);
};
