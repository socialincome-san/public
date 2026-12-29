import { blockMargins } from '@/components/content-blocks/block-margins';
import { ContentImage } from '@/components/content-blocks/content-image';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import { ImageText } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';

type Props = {
	blok: ImageText;
};

export const ImageTextBlock = ({ blok }: Props) => {
	const { content, image, imageToTextRatio, layout } = blok;

	if (!content) {
		return null;
	}

	const widthClassesByRatio = {
		'': { image: 'md:w-1/2', text: 'md:w-1/2' },
		'1/3': { image: 'md:w-1/3', text: 'md:w-2/3' },
		'1/2': { image: 'md:w-1/2', text: 'md:w-1/2' },
		'2/3': { image: 'md:w-2/3', text: 'md:w-1/3' },
	};

	const resolvedImageToTextRatio = imageToTextRatio ?? '1/2';

	const widthClasses = widthClassesByRatio[resolvedImageToTextRatio] ?? widthClassesByRatio['1/2'];

	return (
		<BlockWrapper {...storyblokEditable(blok)} {...blockMargins(blok)}>
			<div
				className={cn(
					'text-foreground flex flex-col gap-14 text-lg md:flex-row md:items-center',
					layout === 'imageRight' && 'md:flex-row-reverse',
				)}
			>
				{image.filename && (
					<div className={cn('order-2 md:order-none', widthClasses.image)}>
						<ContentImage image={image} />
					</div>
				)}
				<div className={cn('order-1 flex-1 md:order-none', widthClasses.text)}>
					<RichTextRenderer richTextDocument={content} />
				</div>
			</div>
		</BlockWrapper>
	);
};
