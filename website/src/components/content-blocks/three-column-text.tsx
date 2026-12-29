import { isCardBackground, RichTextSurface, Surface } from '@/components/content-blocks/rich-text-surface';
import { TextBlockFrame, type TextBlockPlacement } from '@/components/content-blocks/text-block-frame';
import type { ThreeColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';

type Props = {
	blok: ThreeColumnText;
	placement?: TextBlockPlacement;
};

export const ThreeColumnTextBlock = ({ blok, placement = 'page' }: Props) => {
	const { sharedBackground } = blok;
	const hasSharedCard = isCardBackground(sharedBackground);
	const columns = [
		{ key: 'left', text: blok.leftText, image: blok.leftImage, background: blok.leftBackground },
		{ key: 'middle', text: blok.middleText, image: blok.middleImage, background: blok.middleBackground },
		{ key: 'right', text: blok.rightText, image: blok.rightImage, background: blok.rightBackground },
	].map((column) => (hasSharedCard ? { ...column, background: undefined } : column));

	if (columns.every(({ text, image }) => !text && !image?.filename)) {
		return null;
	}

	const hasImage = columns.some(({ image }) => Boolean(image?.filename));
	const hasColumnCard = columns.some(({ background }) => isCardBackground(background));

	return (
		<TextBlockFrame blok={blok} placement={placement} wide={blok.wide}>
			{/* The columns follow the width of the block, not of the screen: the text column of an article is too
			    narrow for three, so they stack there unless the block is wide */}
			<div className="text-foreground @container text-lg">
				<Surface background={sharedBackground}>
					<div className={cn('grid gap-6 @4xl:grid-cols-3', hasSharedCard && 'gap-10', !hasColumnCard && '@4xl:gap-14')}>
						{columns.map(({ key, text, image, background }) => (
							<div key={key} className="min-w-0">
								{(text || image?.filename) && (
									<RichTextSurface
										content={text}
										background={background}
										image={image}
										trimmed={hasSharedCard || hasImage}
									/>
								)}
							</div>
						))}
					</div>
				</Surface>
			</div>
		</TextBlockFrame>
	);
};
