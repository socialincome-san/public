import NextImage from 'next/image';
import { type CSSProperties, type ReactNode } from 'react';
import { cn } from '../../../cn';

type CtaBannerProps = {
	title: ReactNode;
	description?: ReactNode;
	action: ReactNode;
	// Decorative background, hidden from screen readers; the gradient keeps the text readable on the left
	imageSrc?: string;
	// Where the image is anchored when it is cropped, e.g. "60% 78%"; without it the right side stays in view
	imagePosition?: string;
	// Compact for a narrow place such as the end of a list in a dialog
	size?: 'default' | 'compact';
};

type ImageStyle = CSSProperties & Record<`--${string}`, string>;

export const CtaBanner = ({ title, description, action, imageSrc, imagePosition, size = 'default' }: CtaBannerProps) => {
	const isCompact = size === 'compact';
	const imageStyle: ImageStyle | undefined = imagePosition ? { '--cta-banner-object-position': imagePosition } : undefined;

	return (
		<section
			className={cn(
				'bg-accent-foreground relative overflow-hidden rounded-3xl px-6 scheme-dark',
				isCompact ? 'py-8' : 'py-12 md:px-10 md:pt-16 md:pb-14',
			)}
		>
			{imageSrc ? (
				<div aria-hidden className="pointer-events-none absolute inset-0" style={imageStyle}>
					<NextImage
						src={imageSrc}
						alt=""
						fill
						sizes="(max-width: 768px) 100vw, 1200px"
						className={cn(
							'object-cover',
							imagePosition
								? '[object-position:var(--cta-banner-object-position)]'
								: 'object-[70%_center] md:object-[right_center]',
						)}
					/>
					<div className="from-accent-foreground/95 via-accent-foreground/80 to-accent-foreground/20 md:from-accent-foreground/95 md:via-accent-foreground/60 absolute inset-0 bg-linear-to-br md:to-transparent" />
					<div className="absolute inset-0 bg-black/20" />
				</div>
			) : null}
			<div className="relative z-10 flex flex-col gap-5">
				<h2
					className={cn(
						'font-medium text-pretty text-white',
						isCompact ? 'text-2xl leading-tight' : 'text-4xl leading-none',
					)}
				>
					{title}
				</h2>
				{description ? <p className="max-w-[488px] text-base leading-6 text-white">{description}</p> : null}
				<div>{action}</div>
			</div>
		</section>
	);
};
