import { isCardBackground, RichTextSurface } from '@/components/content-blocks/rich-text-surface';
import { TextBlockFrame, type TextBlockPlacement } from '@/components/content-blocks/text-block-frame';
import { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';

type Props = {
	blok: Text;
	placement?: TextBlockPlacement;
};

const defaultWidthRatio = 'twoThirds';

const widthClassesByRatio = {
	'': 'sm:w-2/3',
	full: '',
	fourFifths: 'sm:w-4/5',
	twoThirds: 'sm:w-2/3',
	half: 'sm:w-1/2',
	third: 'sm:w-1/3',
};

export const TextBlock = ({ blok, placement = 'page' }: Props) => {
	const { content, widthRatio, align, background } = blok;

	if (!content) {
		return null;
	}

	const widthClass = widthClassesByRatio[widthRatio ?? defaultWidthRatio];

	return (
		<TextBlockFrame blok={blok} placement={placement}>
			<div
				className={cn(
					'text-foreground text-lg',
					// In a dark card of a two-column block
					!isCardBackground(background) && 'in-[.scheme-dark]:text-inherit',
					widthClass,
					align === 'center' && 'mx-auto text-center',
				)}
			>
				<RichTextSurface content={content} background={background} />
			</div>
		</TextBlockFrame>
	);
};
