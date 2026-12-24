import { isCardBackground, RichTextSurface } from '@/components/content-blocks/rich-text-surface';
import { TextBlockFrame, type TextBlockPlacement } from '@/components/content-blocks/text-block-frame';
import type { ThreeColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';

type Props = {
	blok: ThreeColumnText;
	placement?: TextBlockPlacement;
};

export const ThreeColumnTextBlock = ({ blok, placement = 'page' }: Props) => {
	const columns = [
		{ key: 'left', text: blok.leftText, background: blok.leftBackground },
		{ key: 'middle', text: blok.middleText, background: blok.middleBackground },
		{ key: 'right', text: blok.rightText, background: blok.rightBackground },
	];

	if (columns.every(({ text }) => !text)) {
		return null;
	}

	const hasCard = columns.some(({ background }) => isCardBackground(background));

	return (
		<TextBlockFrame blok={blok} placement={placement} wide={blok.wide}>
			{/* The columns follow the width of the block, not of the screen: the text column of an article is too
			    narrow for three, so they stack there unless the block is wide */}
			<div className="@container">
				<div
					className={cn(
						'text-foreground grid gap-6 text-lg @4xl:grid-cols-3',
						!hasCard && 'in-[.scheme-dark]:text-inherit @4xl:gap-14',
					)}
				>
					{columns.map(({ key, text, background }) => (
						<div key={key} className="min-w-0">
							{text && <RichTextSurface content={text} background={background} />}
						</div>
					))}
				</div>
			</div>
		</TextBlockFrame>
	);
};
