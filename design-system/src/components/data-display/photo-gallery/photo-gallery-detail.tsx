'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Image from 'next/image';
import {
	type CSSProperties,
	type KeyboardEvent,
	type MouseEvent,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { cn } from '../../../cn';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../overlays/dialog/dialog';
import {
	centeredScrollTop,
	currentPhotoInColumn,
	DETAIL_FRAME_RATIO,
	detailTrackOffset,
	detailWidth,
} from './gallery-layout';

export type GalleryPhoto = {
	id: string;
	/** For the pile: about 300px wide, cropped to 300 × 206. */
	src: string;
	/** For the detail view: the uncropped photo. Falls back to `src`. */
	detailSrc?: string;
	alt: string;
	/** Accessible name of the photo, e.g. "Open photo 3 of 20: Market in Kenema". */
	openLabel: string;
	/** Width divided by height, so the detail view shows the photo whole. Without it the photo is cropped to 19:12. */
	aspectRatio?: number;
};

export type GalleryLabels = { close: string; previous: string; next: string };

const DETAIL_SIZES = '(min-width: 40rem) 760px, 100vw';
const TRACK_GAP_REM = 2.5;

type TrackStyle = CSSProperties & { '--gallery-detail-height': string };

// As high as the frame of the design, less on a low or narrow screen. Below 31rem of height, e.g. on a phone held
// sideways, the photos also take the room that otherwise stays free above and below them: 100dvh - 15rem would
// leave them tiny, and nothing under 15rem
const trackStyle: TrackStyle = {
	'--gallery-detail-height': 'min(30rem, max(100dvh - 15rem, min(100dvh - 8.5rem, 16rem)), (100vw - 2rem) * 12 / 19)',
};

const controlClassName =
	'grid shrink-0 place-items-center rounded-full border border-white/30 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-hidden aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:size-5.5';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Fills its positioned parent, which has the size and shape of the photo before the file has loaded
const DetailImage = ({ photo, eager }: { photo: GalleryPhoto; eager: boolean }) => (
	<Image
		src={photo.detailSrc ?? photo.src}
		alt={photo.alt}
		width={1600}
		height={Math.round(1600 / (photo.aspectRatio ?? DETAIL_FRAME_RATIO))}
		sizes={DETAIL_SIZES}
		loading={eager ? 'eager' : 'lazy'}
		draggable={false}
		className="absolute inset-0 size-full object-cover"
	/>
);

type BarsProps = {
	photos: GalleryPhoto[];
	index: number;
	onSelect: (index: number) => void;
};

/** One bar per photo, as below the carousels; the bar of the current photo fills. */
const DetailBars = ({ photos, index, onSelect }: BarsProps) => (
	<div className={cn('flex min-w-0 items-center justify-center', photos.length > 10 ? 'gap-1.5' : 'gap-4')}>
		{photos.map((photo, photoIndex) => (
			<button
				key={photo.id}
				type="button"
				aria-label={photo.openLabel}
				aria-current={photoIndex === index ? 'true' : undefined}
				onClick={() => onSelect(photoIndex)}
				// Higher than the bar it shows, so it is easier to hit
				className="flex h-6 w-16 min-w-0 cursor-pointer items-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-current"
			>
				<span className="relative h-1.5 w-full overflow-hidden rounded-full bg-current/25">
					<span
						className={cn(
							'absolute inset-0 origin-left rounded-full bg-current transition-transform duration-500 ease-out motion-reduce:transition-none',
							photoIndex === index ? 'scale-x-100' : 'scale-x-0',
						)}
					/>
				</span>
			</button>
		))}
	</div>
);

type ContentProps = {
	title: string;
	photos: GalleryPhoto[];
	initialIndex: number;
};

type SheetProps = ContentProps & { hideTitle: boolean };

type TrackProps = ContentProps & {
	labels: GalleryLabels;
	onClose: () => void;
	onCloseAutoFocus: (event: Event) => void;
};

/** Full screen: the photos in a row at one height, the current one in the middle. */
const DetailTrack = ({ title, photos, initialIndex, labels, onClose, onCloseAutoFocus }: TrackProps) => {
	const [index, setIndex] = useState(initialIndex);
	const show = (target: number) => setIndex(Math.max(0, Math.min(photos.length - 1, target)));
	const handleKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'ArrowLeft') {
			show(index - 1);
		} else if (event.key === 'ArrowRight') {
			show(index + 1);
		}
	};
	// The view covers the overlay, so it takes the click beside the photos that closes a dialog
	const closeOnBackdrop = (event: MouseEvent) => {
		if (event.target instanceof HTMLElement && event.target.dataset.backdrop !== undefined) {
			onClose();
		}
	};
	const offset = detailTrackOffset(
		photos.map((photo) => photo.aspectRatio),
		index,
	);

	return (
		<DialogPrimitive.Content
			aria-modal
			aria-describedby={undefined}
			data-backdrop
			onKeyDown={handleKeyDown}
			onClick={closeOnBackdrop}
			onCloseAutoFocus={onCloseAutoFocus}
			className="data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-[110] overflow-hidden text-base text-white scheme-dark outline-hidden duration-200 motion-reduce:animate-none"
		>
			<DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
			{/* First in the DOM, so it receives the focus when the dialog opens */}
			<DialogPrimitive.Close
				aria-label={labels.close}
				className={cn(controlClassName, 'absolute top-6 right-7 z-10 size-13')}
			>
				<X aria-hidden />
			</DialogPrimitive.Close>
			{/* The bottom padding lifts the photos a little above the middle, away from the controls */}
			<div data-backdrop style={trackStyle} className="absolute inset-0 flex items-center pb-12">
				<div
					data-backdrop
					// Starts in the middle of the screen and moves left by the photos before the current one and half of it
					className="ease-settle ml-[50%] flex w-max shrink-0 items-center gap-10 transition-transform duration-500 motion-reduce:transition-none"
					style={{
						transform: `translateX(calc(var(--gallery-detail-height) * ${-offset} - ${index * TRACK_GAP_REM}rem))`,
					}}
				>
					{photos.map((photo, photoIndex) => (
						<button
							key={photo.id}
							type="button"
							// Arrow keys and the buttons below move between photos; the other photos are a shortcut for the pointer
							tabIndex={-1}
							aria-current={photoIndex === index ? 'true' : undefined}
							onClick={() => show(photoIndex)}
							style={{
								aspectRatio: photo.aspectRatio ?? DETAIL_FRAME_RATIO,
								width: `calc(var(--gallery-detail-height) * ${detailWidth(photo.aspectRatio)})`,
							}}
							// The backdrop lets the page through, so a layer dims the other photos instead of their opacity
							className={cn(
								'bg-background rounded-photo after:bg-foreground/55 relative shrink-0 overflow-hidden outline-hidden after:absolute after:inset-0 after:transition-opacity after:duration-500 motion-reduce:after:transition-none',
								photoIndex === index ? 'cursor-default after:opacity-0' : 'cursor-pointer',
							)}
						>
							<DetailImage photo={photo} eager={Math.abs(photoIndex - index) <= 1} />
						</button>
					))}
				</div>
			</div>
			<div className="absolute inset-x-0 bottom-7 mx-auto flex max-w-4xl items-center justify-center gap-5 px-7">
				<button
					type="button"
					aria-label={labels.previous}
					// Not `disabled`: a focused button that gets disabled loses the focus, and the arrow keys with it
					aria-disabled={index === 0}
					onClick={() => show(index - 1)}
					className={cn(controlClassName, 'size-12')}
				>
					<ChevronLeft aria-hidden />
				</button>
				<DetailBars photos={photos} index={index} onSelect={show} />
				<button
					type="button"
					aria-label={labels.next}
					aria-disabled={index === photos.length - 1}
					onClick={() => show(index + 1)}
					className={cn(controlClassName, 'size-12')}
				>
					<ChevronRight aria-hidden />
				</button>
			</div>
			<span aria-live="polite" className="sr-only">
				{index + 1} / {photos.length}
			</span>
		</DialogPrimitive.Content>
	);
};

// Photo positions inside the scrolling area, whatever sits above the column
const columnPhotos = (scroller: HTMLElement, column: HTMLElement) => {
	const origin = scroller.getBoundingClientRect().top - scroller.scrollTop;

	return [...column.children].map((child) => {
		const { top, height } = child.getBoundingClientRect();

		return { top: top - origin, height };
	});
};

/** In the bottom sheet of a phone: the photos below each other at full width, to scroll through. */
const DetailSheet = ({ title, hideTitle, photos, initialIndex }: SheetProps) => {
	const [index, setIndex] = useState(initialIndex);
	const columnRef = useRef<HTMLDivElement>(null);
	const frameRef = useRef(0);
	// A scroll started by a bar already knows its photo; until it arrives there, or the visitor takes over, the
	// scroll position does not set it. A smooth scroll through many photos can take well over a second
	const scrollingToRef = useRef<number | null>(null);
	// Where opening or a bar put the column. Resting there, the photo that was asked for stays the current one,
	// also where several photos share a scroll position
	const placedAtRef = useRef(-1);

	const measure = () => {
		const column = columnRef.current;
		const scroller = column?.parentElement;

		return column && scroller ? { scroller, positions: columnPhotos(scroller, column) } : undefined;
	};

	useLayoutEffect(() => {
		const measured = measure();
		const photo = measured?.positions[initialIndex];
		if (measured && photo) {
			const { scroller } = measured;
			scroller.scrollTop = centeredScrollTop(photo, scroller.clientHeight, scroller.scrollHeight);
			placedAtRef.current = scroller.scrollTop;
		}
	}, [initialIndex]);

	useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

	const followScroll = () => {
		if (frameRef.current) {
			return;
		}
		frameRef.current = requestAnimationFrame(() => {
			frameRef.current = 0;
			const measured = measure();
			if (measured && scrollingToRef.current !== null) {
				if (Math.abs(measured.scroller.scrollTop - scrollingToRef.current) >= 1) {
					return;
				}
				scrollingToRef.current = null;
			}
			// When all photos fit there is nothing to follow, and the bars stay on the photo that was opened
			if (
				!measured ||
				Math.abs(measured.scroller.scrollTop - placedAtRef.current) < 1 ||
				measured.scroller.scrollHeight <= measured.scroller.clientHeight + 2
			) {
				return;
			}
			const { scroller, positions } = measured;
			// The column left the place it was put in: from here on its position alone says which photo is current
			placedAtRef.current = -1;
			setIndex(currentPhotoInColumn(positions, scroller.scrollTop, scroller.clientHeight, scroller.scrollHeight));
		});
	};
	const takeOver = () => {
		scrollingToRef.current = null;
	};
	const show = (target: number) => {
		setIndex(target);
		const measured = measure();
		const photo = measured?.positions[target];
		if (!measured || !photo) {
			return;
		}
		const { scroller } = measured;
		const top = centeredScrollTop(photo, scroller.clientHeight, scroller.scrollHeight);
		scrollingToRef.current = top;
		placedAtRef.current = top;
		scroller.scrollTo({
			top,
			behavior: prefersReducedMotion() ? 'auto' : 'smooth',
		});
	};

	return (
		<>
			<DialogHeader>
				<DialogTitle size="sm" visuallyHidden={hideTitle}>
					{title}
				</DialogTitle>
			</DialogHeader>
			<DialogBody onScroll={followScroll} onPointerDown={takeOver} onWheel={takeOver} onKeyDown={takeOver}>
				<div ref={columnRef} className="flex flex-col gap-4">
					{photos.map((photo, photoIndex) => (
						<div
							key={photo.id}
							style={{ aspectRatio: photo.aspectRatio ?? DETAIL_FRAME_RATIO }}
							className="bg-muted relative w-full shrink-0 overflow-hidden rounded-2xl"
						>
							<DetailImage photo={photo} eager={Math.abs(photoIndex - initialIndex) <= 1} />
						</div>
					))}
				</div>
			</DialogBody>
			<DialogFooter>
				<DetailBars photos={photos} index={index} onSelect={show} />
			</DialogFooter>
		</>
	);
};

type Props = {
	title: string;
	/** Shows no title in the sheet; screen readers still get it. */
	hideTitle: boolean;
	photos: GalleryPhoto[];
	open: boolean;
	/** The photo to open on. */
	initialIndex: number;
	/** A bottom sheet for phones, in place of the full-screen track. Decide when opening; it must not change while open. */
	sheet: boolean;
	labels: GalleryLabels;
	onClose: () => void;
	onCloseAutoFocus: (event: Event) => void;
};

/** The photos of a `PhotoGallery` in large, opened on one photo. */
export const PhotoGalleryDetail = ({
	title,
	hideTitle,
	photos,
	open,
	initialIndex,
	sheet,
	labels,
	onClose,
	onCloseAutoFocus,
}: Props) => {
	const handleOpenChange = (next: boolean) => {
		if (!next) {
			onClose();
		}
	};

	if (sheet) {
		return (
			<Dialog open={open} onOpenChange={handleOpenChange}>
				<DialogContent closeLabel={labels.close} aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
					<DetailSheet title={title} hideTitle={hideTitle} photos={photos} initialIndex={initialIndex} />
				</DialogContent>
			</Dialog>
		);
	}

	return (
		<DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
			<DialogPrimitive.Portal>
				{/* The backdrop and stacking of Dialog: above the navigation */}
				<DialogPrimitive.Overlay className="bg-foreground/80 data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-[110] duration-200 motion-reduce:animate-none" />
				<DetailTrack
					title={title}
					photos={photos}
					initialIndex={initialIndex}
					labels={labels}
					onClose={onClose}
					onCloseAutoFocus={onCloseAutoFocus}
				/>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
};
