'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { cn } from '../../../cn';
import { Button } from '../../actions/button/button';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '../carousel/carousel';

type TeaserCarouselItem = {
	id: string;
	title: string;
	href: string;
	image?: {
		src: string;
		// Keeps the subject in view when the frame crops the image, e.g. "50% 20%"
		objectPosition?: string;
	};
	// Accessible name of the bar that shows this item
	selectLabel: string;
};

type TeaserCarouselProps = {
	// Accessible name of the carousel
	label: string;
	items: TeaserCarouselItem[];
	linkLabel: string;
	previousLabel: string;
	nextLabel: string;
};

const objectPositionStyle = (objectPosition = 'center'): CSSProperties & { '--teaser-object-position': string } => ({
	'--teaser-object-position': objectPosition,
});

const TeaserCarouselSlides = ({ label, items, linkLabel, previousLabel, nextLabel }: TeaserCarouselProps) => {
	const id = useId();
	const [api, setApi] = useState<CarouselApi>();
	const [selectedIndex, setSelectedIndex] = useState(0);
	// The images are lazy, so the first one loads when the carousel comes near the screen
	const [isNearScreen, setIsNearScreen] = useState(false);

	useEffect(() => {
		if (!api) {
			return;
		}
		const updateSelectedIndex = () => setSelectedIndex(api.selectedScrollSnap());
		api.on('select', updateSelectedIndex);
		api.on('reInit', updateSelectedIndex);

		return () => {
			api.off('select', updateSelectedIndex);
			api.off('reInit', updateSelectedIndex);
		};
	}, [api]);

	// The list can get shorter while an editor changes it in a live preview
	const activeIndex = Math.min(selectedIndex, items.length - 1);
	const activeItem = items[activeIndex];
	if (!activeItem) {
		return null;
	}

	const hasSeveral = items.length > 1;
	// Loaded ahead of time, so that a swipe does not reveal an empty slide
	const isNextToActive = (index: number) => {
		const distance = Math.abs(index - activeIndex);

		return distance <= 1 || distance === items.length - 1;
	};
	const titleId = `${id}-title`;
	const linkId = `${id}-link`;

	return (
		<div className="@container w-full">
			<Carousel
				aria-label={label}
				setApi={setApi}
				gap="none"
				opts={{
					loop: hasSeveral,
					watchDrag: hasSeveral,
					breakpoints: { '(prefers-reduced-motion: reduce)': { duration: 0 } },
				}}
			>
				<div className="bg-foreground @2xl:rounded-5xl relative overflow-hidden rounded-3xl scheme-dark">
					<CarouselContent>
						{items.map((item, index) => (
							<CarouselItem key={item.id} aria-hidden={index !== activeIndex}>
								<div style={objectPositionStyle(item.image?.objectPosition)}>
									{/* A larger click target for the link below, which is the one for keyboards and screen readers */}
									<Link
										href={item.href}
										tabIndex={-1}
										aria-hidden="true"
										draggable={false}
										className="relative block aspect-4/5 min-h-96 @lg:aspect-video @lg:min-h-0"
									>
										{item.image ? (
											<Image
												src={item.image.src}
												alt=""
												fill
												// The portrait frame on phones shows a part of a landscape image that is about twice as wide
												sizes="(min-width: 1280px) 1280px, (min-width: 640px) 100vw, 220vw"
												loading={isNearScreen && isNextToActive(index) ? 'eager' : 'lazy'}
												onLoad={() => setIsNearScreen(true)}
												draggable={false}
												className="object-cover [object-position:var(--teaser-object-position)]"
											/>
										) : null}
									</Link>
								</div>
							</CarouselItem>
						))}
					</CarouselContent>

					<div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-5 bg-linear-to-t from-black/85 via-black/55 to-transparent p-5 pt-28 @lg:flex-row @lg:items-end @lg:justify-between @lg:gap-8 @2xl:p-8 @2xl:pt-32 @5xl:p-10 @5xl:pt-40">
						<div aria-live="polite" aria-atomic="true" className="min-w-0 text-white">
							{hasSeveral ? (
								<p className="mb-1 text-sm tabular-nums @2xl:text-base">
									{activeIndex + 1}/{items.length}
								</p>
							) : null}
							<h3 id={titleId} className="line-clamp-3 text-2xl font-medium text-balance @5xl:text-3xl">
								{activeItem.title}
							</h3>
						</div>
						<div className="pointer-events-auto flex shrink-0 flex-wrap items-center justify-between gap-3">
							<Button variant="outline" asChild>
								<Link id={linkId} href={activeItem.href} aria-labelledby={`${linkId} ${titleId}`}>
									{/* Wraps in a narrow column, also on a large screen */}
									<span className="whitespace-normal">{linkLabel}</span>
									<ArrowRight aria-hidden="true" />
								</Link>
							</Button>
							{hasSeveral ? (
								<div className="flex shrink-0 gap-2">
									<Button
										type="button"
										variant="outline-inverse"
										size="icon-xl"
										aria-label={previousLabel}
										onClick={() => api?.scrollPrev()}
									>
										<ArrowLeft aria-hidden="true" />
									</Button>
									<Button
										type="button"
										variant="outline-inverse"
										size="icon-xl"
										aria-label={nextLabel}
										onClick={() => api?.scrollNext()}
									>
										<ArrowRight aria-hidden="true" />
									</Button>
								</div>
							) : null}
						</div>
					</div>
				</div>

				{hasSeveral ? (
					<div className="mt-3 flex flex-wrap items-center justify-center">
						{items.map((item, index) => (
							<button
								key={item.id}
								type="button"
								onClick={() => api?.scrollTo(index)}
								aria-label={item.selectLabel}
								aria-current={index === activeIndex ? 'true' : undefined}
								className="group focus-visible:ring-ring cursor-pointer rounded-full px-1.5 py-3 focus-visible:ring-2 focus-visible:outline-hidden"
							>
								<span
									className={cn(
										'block h-2 rounded-full transition-all motion-reduce:transition-none',
										index === activeIndex ? 'bg-primary w-8' : 'bg-primary/25 group-hover:bg-primary/50 w-3',
									)}
								/>
							</button>
						))}
					</div>
				) : null}
			</Carousel>
		</div>
	);
};

// An empty list unmounts the slides, so a list that comes back starts at the first one
export const TeaserCarousel = (props: TeaserCarouselProps) =>
	props.items.length ? <TeaserCarouselSlides {...props} /> : null;
