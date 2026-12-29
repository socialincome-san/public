import type { ImageWithCaption as ImageWithCaptionBlok } from '@/generated/storyblok/types/109655/storyblok-components';
import { getDimensionsFromStoryblokImageUrl } from '@/lib/storyblok/storyblok-utils';
import { cn } from '@socialincome/design-system/cn';
import { Card } from '@socialincome/design-system/data-display/card/card';
import Image from 'next/image';

type Props = ImageWithCaptionBlok;

// Breaks wide images and maps out of the article's max-w-2xl text column up to 800px wide.
// Gated behind `lg:` so the breakout math never has to fight overflow-x-clip on narrower viewports.
export const WIDE_BREAKOUT_CLASSES = 'lg:relative lg:left-1/2 lg:w-screen lg:max-w-[800px] lg:-translate-x-1/2';

const figureLayoutClasses = {
	default: 'my-8 w-full',
	wide: cn('my-8 w-full', WIDE_BREAKOUT_CLASSES),
	half: 'w-full lg:w-1/2',
};

// Puts transparent images, such as SVGs, on a card so they stand out from the page background
const getCardSurface = (background: Props['background']) => {
	switch (background) {
		case 'white':
			return 'default';
		case 'darkBlue':
			return 'primary';
		default:
			return undefined;
	}
};

const SingleFigure = ({
	image,
	caption,
	layout,
	background,
}: {
	image: Props['image'];
	caption?: string;
	layout: keyof typeof figureLayoutClasses;
	background: Props['background'];
}) => {
	if (!image?.filename) {
		return null;
	}

	const dimensions = getDimensionsFromStoryblokImageUrl(image.filename);

	const cardSurface = getCardSurface(background);
	const picture = (
		<Image
			src={image.filename}
			alt={image.alt ?? ''}
			className="h-auto w-full rounded-xl object-contain"
			width={dimensions.width ?? 1200}
			height={dimensions.height ?? 800}
		/>
	);

	return (
		<figure className={figureLayoutClasses[layout]}>
			{cardSurface ? (
				<Card surface={cardSurface} elevation="flat" padding="compact">
					{picture}
				</Card>
			) : (
				picture
			)}
			{caption && (
				<figcaption className={cn('text-muted-foreground mt-3 text-base', layout === 'half' && 'text-center')}>
					{caption}
				</figcaption>
			)}
		</figure>
	);
};

export const ImageWithCaption = ({ image, caption, layout, background, image2, caption2 }: Props) => {
	if (!image?.filename) {
		return null;
	}

	if (layout === 'sideBySide' && image2?.filename) {
		return (
			<div className={cn('my-8 flex flex-col gap-6 lg:flex-row', WIDE_BREAKOUT_CLASSES)}>
				<SingleFigure image={image} caption={caption} layout="half" background={background} />
				<SingleFigure image={image2} caption={caption2} layout="half" background={background} />
			</div>
		);
	}

	return (
		<SingleFigure image={image} caption={caption} layout={layout === 'wide' ? 'wide' : 'default'} background={background} />
	);
};
