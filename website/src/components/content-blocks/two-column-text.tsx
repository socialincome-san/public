import { TextBlockFrame, type TextBlockPlacement } from '@/components/content-blocks/text-block-frame';
import { TwoColumnTextContent } from '@/components/content-blocks/two-column-text-content';
import type { TwoColumnText } from '@/generated/storyblok/types/109655/storyblok-components';

type Props = {
	blok: TwoColumnText;
	placement?: TextBlockPlacement;
};

export const TwoColumnTextBlock = ({ blok, placement = 'page' }: Props) => {
	const { columnRatio, leftText, rightText, leftBackground, rightBackground } = blok;

	if (!leftText && !rightText) {
		return null;
	}

	return (
		<TextBlockFrame blok={blok} placement={placement} wide={blok.wide}>
			<TwoColumnTextContent
				leftText={leftText}
				rightText={rightText}
				columnRatio={columnRatio}
				leftBackground={leftBackground}
				rightBackground={rightBackground}
			/>
		</TextBlockFrame>
	);
};
