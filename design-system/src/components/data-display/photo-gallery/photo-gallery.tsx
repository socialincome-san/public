'use client';

import { Plus } from 'lucide-react';
import Image from 'next/image';
import {
	type CSSProperties,
	type MouseEvent,
	type PointerEvent,
	type RefObject,
	type TransitionEvent,
	useEffect,
	useReducer,
	useRef,
} from 'react';
import { cn } from '../../../cn';
import {
	type CardTransform,
	type Corner,
	freeCorner,
	type GalleryDevice,
	hoverNudge,
	MAX_GALLERY_PHOTOS,
	pileLayout,
	pileScale,
	type PileStyle,
	scatterExtent,
	scatterLayout,
	stageMetrics,
} from './gallery-layout';
import { type GalleryLabels, type GalleryPhoto, PhotoGalleryDetail } from './photo-gallery-detail';

type Props = {
	/** Seeds the pile, so the server and the browser lay it out the same way, e.g. the id of the gallery. */
	seed: string;
	title: string;
	/**
	 * At most `MAX_GALLERY_PHOTOS` are shown. Cut a longer list before numbering the `openLabel`s, or they count
	 * photos that never show.
	 */
	photos: GalleryPhoto[];
	labels: GalleryLabels;
	/** How the photos lie before they scatter: fanned out, so more of each shows, or almost on top of each other. */
	pile?: PileStyle;
	/** Keeps the title for screen readers only, e.g. when the text around the gallery already introduces the photos. */
	hideTitle?: boolean;
};

type Scatter = { cards: CardTransform[]; device: GalleryDevice; byTouch: boolean };

type State = {
	stage: 'pile' | 'scatter';
	// Kept after collapsing, so the plus badges fade out where they were
	scatter: Scatter | null;
	hovered: number | null;
	// Kept after closing, so the detail view leaves the way it came
	opened: { index: number; sheet: boolean };
	open: boolean;
	animating: boolean;
};

type Action =
	| { type: 'scatter'; scatter: Scatter; hovered: number | null; animate: boolean }
	| { type: 'collapse'; animate: boolean }
	| { type: 'hover'; index: number | null }
	| { type: 'open'; index: number; sheet: boolean; animate: boolean }
	| { type: 'close' }
	| { type: 'settled' };

const initialState: State = {
	stage: 'pile',
	scatter: null,
	hovered: null,
	opened: { index: 0, sheet: false },
	open: false,
	animating: false,
};

const reducer = (state: State, action: Action): State => {
	switch (action.type) {
		case 'scatter':
			return { ...state, stage: 'scatter', scatter: action.scatter, hovered: action.hovered, animating: action.animate };
		case 'collapse':
			return { ...state, stage: 'pile', hovered: null, animating: action.animate && state.stage === 'scatter' };
		case 'hover':
			return { ...state, hovered: action.index };
		case 'open':
			// The photos go back to the pile behind the detail view, so closing it shows the pile
			return {
				...state,
				stage: 'pile',
				hovered: null,
				opened: { index: action.index, sheet: action.sheet },
				open: true,
				animating: action.animate && state.stage === 'scatter',
			};
		case 'close':
			return { ...state, open: false };
		case 'settled':
			return { ...state, animating: false };
	}
};

const SINGLE_CARD: CardTransform = { x: 0, y: 0, rotate: 0, scale: 1 };
// A little longer than the photos take to move
const SETTLE_AFTER_MS = 750;

const cornerClassNames: Record<Corner, string> = {
	'top-right': 'top-2.5 right-2.5',
	'top-left': 'top-2.5 left-2.5',
	'bottom-right': 'right-2.5 bottom-2.5',
	'bottom-left': 'bottom-2.5 left-2.5',
};

type GalleryStyle = CSSProperties & Record<`--gallery-${string}`, string>;
type CardStyle = CSSProperties & { '--gallery-z': number };

const matches = (query: string) => window.matchMedia(query).matches;

// `animating` ends with the transition of the photos. None runs when nothing moved, e.g. for a pointer that
// enters and leaves within one frame, so a timer ends it as well
const startSettling = (timerRef: RefObject<number>, onSettled: () => void) => {
	if (matches('(prefers-reduced-motion: reduce)')) {
		return false;
	}
	window.clearTimeout(timerRef.current);
	timerRef.current = window.setTimeout(onSettled, SETTLE_AFTER_MS);

	return true;
};

/**
 * Photos lying in a pile. Hovering the pile, or tapping it on a touch screen, scatters them; a click on a photo
 * opens it in a full-screen detail view.
 */
export const PhotoGallery = ({ seed, title, photos, labels, pile = 'spread', hideTitle = false }: Props) => {
	const [state, dispatch] = useReducer(reducer, initialState);
	const rootRef = useRef<HTMLElement>(null);
	const cardElementsRef = useRef<(HTMLButtonElement | null)[]>([]);
	// Tells a tap from a click or the Enter key: the first tap on the pile scatters it instead of opening a photo
	const lastInputRef = useRef('mouse');
	// After the detail view closes, a pointer resting on the pile must not scatter it again until it moves
	const hoverLockedRef = useRef(false);
	const settleTimerRef = useRef(0);

	// A scatter is laid out for the width it was made in. When that changes, e.g. as a phone is turned, the photos
	// go back to the pile. The height alone changes whenever a phone browser shows or hides its toolbar
	useEffect(() => {
		if (state.stage !== 'scatter') {
			return undefined;
		}
		const width = window.innerWidth;
		const collapse = () => {
			if (window.innerWidth !== width) {
				dispatch({ type: 'collapse', animate: startSettling(settleTimerRef, () => dispatch({ type: 'settled' })) });
			}
		};
		window.addEventListener('resize', collapse);

		return () => window.removeEventListener('resize', collapse);
	}, [state.stage]);

	// The labels come numbered from outside, so a list that is cut here leaves them counting photos that never show
	useEffect(() => {
		if (process.env.NODE_ENV !== 'production' && photos.length > MAX_GALLERY_PHOTOS) {
			console.warn(
				`PhotoGallery: got ${photos.length} photos and shows the first ${MAX_GALLERY_PHOTOS}. Cut the list before numbering the labels.`,
			);
		}
	}, [photos.length]);

	const cards = photos.slice(0, MAX_GALLERY_PHOTOS);
	const count = cards.length;
	if (count === 0) {
		return null;
	}

	const piled = count === 1 ? [SINGLE_CARD] : pileLayout(seed, count, pile);
	const scattered = state.stage === 'scatter' && state.scatter?.cards.length === count ? state.scatter : null;
	const transforms = scattered ? scattered.cards : piled;
	// The pile is the same on the server and in every browser, so its offsets grow with the photos through CSS
	const offset = (value: number) => (scattered ? `${value}px` : `calc(${value}px * var(--gallery-pile-scale))`);
	const mobile = stageMetrics(count, 'mobile', pile);
	const desktop = stageMetrics(count, 'desktop', pile);
	const scatterArea = scattered && {
		...scatterExtent(scattered.cards, scattered.device),
		center: (scattered.device === 'desktop' ? desktop : mobile).center,
	};
	const style: GalleryStyle = {
		'--gallery-spread': String(pileScale(pile, 'mobile')),
		'--gallery-spread-md': String(pileScale(pile, 'desktop')),
		'--gallery-center': `${mobile.center}px`,
		'--gallery-center-md': `${desktop.center}px`,
		// Without a title the pile lies in the middle of its room
		'--gallery-stage': `${mobile.center + (hideTitle ? mobile.center : mobile.titleOffset)}px`,
		'--gallery-stage-md': `${desktop.center + (hideTitle ? desktop.center : desktop.titleOffset)}px`,
	};

	const animates = () => startSettling(settleTimerRef, () => dispatch({ type: 'settled' }));
	// The photos may reach into the gutters of the page, but not past the viewport
	const availableWidth = () => {
		const root = rootRef.current;
		if (!root) {
			return undefined;
		}
		const { left, width } = root.getBoundingClientRect();
		const center = left + width / 2;

		return 2 * Math.min(center, document.documentElement.clientWidth - center);
	};
	const scatter = (hovered: number | null, byTouch: boolean) => {
		const device = matches('(width >= 48rem)') ? 'desktop' : 'mobile';
		const top = rootRef.current?.getBoundingClientRect().top;
		const above = top === undefined ? undefined : top + window.scrollY + (device === 'desktop' ? desktop : mobile).center;
		dispatch({
			type: 'scatter',
			hovered,
			animate: animates(),
			scatter: { cards: scatterLayout(count, device, Math.random, { width: availableWidth(), above }), device, byTouch },
		});
	};
	const handleCardEnter = (event: PointerEvent, index: number) => {
		if (event.pointerType !== 'mouse' || hoverLockedRef.current) {
			return;
		}
		if (state.stage === 'pile' && count > 1) {
			scatter(index, false);
		} else {
			dispatch({ type: 'hover', index });
		}
	};
	const handleCardMove = (event: PointerEvent, index: number) => {
		if (hoverLockedRef.current && event.pointerType === 'mouse') {
			hoverLockedRef.current = false;
			handleCardEnter(event, index);
		}
	};
	const handleCardClick = (index: number) => {
		const isTap = lastInputRef.current !== 'mouse' && lastInputRef.current !== 'keyboard';
		if (isTap && state.stage === 'pile' && count > 1) {
			scatter(null, true);

			return;
		}
		dispatch({ type: 'open', index, sheet: matches('(width < 40rem)'), animate: animates() });
	};
	// A tap on the empty space between the photos
	const handleClick = (event: MouseEvent) => {
		if (scattered?.byTouch && event.target instanceof Element && !event.target.closest('button')) {
			dispatch({ type: 'collapse', animate: animates() });
		}
	};
	const handleTransitionEnd = (event: TransitionEvent) => {
		if (state.animating && event.propertyName === 'transform') {
			dispatch({ type: 'settled' });
		}
	};

	return (
		<>
			<figure
				ref={rootRef}
				data-stage={scattered ? 'scatter' : 'pile'}
				data-animating={state.animating}
				style={style}
				// Scattered photos lie over the content around the gallery, also while they return to the pile
				className="group/gallery relative isolate m-0 w-full text-base select-none [--gallery-pile-scale:var(--gallery-spread)] data-[animating=true]:z-30 data-[stage=scatter]:z-30 md:[--gallery-pile-scale:var(--gallery-spread-md)]"
				onPointerDown={(event) => {
					lastInputRef.current = event.pointerType;
				}}
				onKeyDown={() => {
					lastInputRef.current = 'keyboard';
				}}
				onPointerLeave={(event) => {
					if (event.pointerType === 'mouse' && state.stage === 'scatter') {
						dispatch({ type: 'collapse', animate: animates() });
					}
				}}
				onClick={handleClick}
				onTransitionEnd={handleTransitionEnd}
			>
				<div className="relative h-(--gallery-stage) md:h-(--gallery-stage-md)">
					{scatterArea && (
						// Scattered photos lie outside the box of the gallery. With a mouse this keeps the pointer inside it in
						// the gaps between them; on a touch screen a tap anywhere beside the photos sends them back
						<div
							aria-hidden
							style={
								scattered?.byTouch
									? undefined
									: {
											top: scatterArea.center - scatterArea.up,
											left: `calc(50% - ${scatterArea.left}px)`,
											width: scatterArea.left + scatterArea.right,
											height: scatterArea.up + scatterArea.down,
										}
							}
							className={scattered?.byTouch ? 'fixed inset-0' : 'absolute'}
						/>
					)}
					{cards.map((photo, index) => {
						const { x, y, rotate, scale } = transforms[index];
						const cardStyle: CardStyle = {
							transform: `translate(${offset(x)}, ${offset(y)}) rotate(${rotate}deg) scale(${scale})`,
							'--gallery-z': count - index,
						};
						const corner = state.scatter?.cards[index]
							? freeCorner(state.scatter.cards, index, state.scatter.device)
							: 'top-right';
						const showBadge = scattered !== null && (scattered.byTouch || state.hovered === index);
						// With a mouse the photo under the pointer stands out: it comes out of the pile a little, the others get darker
						const byMouse = scattered !== null && !scattered.byTouch;
						const nudge = byMouse && state.hovered === index ? hoverNudge(scattered.cards, index, scattered.device) : null;

						return (
							<button
								key={photo.id}
								ref={(element) => {
									cardElementsRef.current[index] = element;
								}}
								type="button"
								aria-label={photo.openLabel}
								style={cardStyle}
								onClick={() => handleCardClick(index)}
								onPointerEnter={(event) => handleCardEnter(event, index)}
								onPointerMove={(event) => handleCardMove(event, index)}
								onPointerLeave={() => {
									if (state.hovered === index) {
										dispatch({ type: 'hover', index: null });
									}
								}}
								// A focused photo comes to the top, so its focus ring is never hidden under the pile
								className="ease-settle focus-visible:ring-ring md:rounded-photo absolute top-(--gallery-center) left-1/2 z-(--gallery-z) -mt-[76px] -ml-[110px] h-[152px] w-[220px] cursor-zoom-in rounded-2xl outline-hidden transition-transform duration-650 group-data-[animating=true]/gallery:will-change-transform focus-visible:z-30 focus-visible:ring-2 focus-visible:ring-offset-2 motion-reduce:transition-none md:top-(--gallery-center-md) md:-mt-[103px] md:-ml-[150px] md:h-[206px] md:w-[300px]"
							>
								{/* The photo moves inside the button, which stays under the pointer */}
								<span
									style={nudge ? { translate: `${nudge.x}px ${nudge.y}px` } : undefined}
									className={cn(
										'bg-background shadow-photo md:rounded-photo absolute inset-0 overflow-hidden rounded-2xl transition-[translate,scale] duration-200 ease-out after:absolute after:inset-0 after:bg-black after:opacity-0 after:transition-opacity after:duration-200 motion-reduce:transition-none motion-reduce:after:transition-none',
										nudge && 'scale-103',
										byMouse && state.hovered !== index && 'after:opacity-5',
									)}
								>
									<Image
										src={photo.src}
										alt=""
										width={300}
										height={206}
										sizes="(min-width: 48rem) 300px, 220px"
										draggable={false}
										className="size-full object-cover"
									/>
									<span
										aria-hidden
										className={cn(
											'text-foreground shadow-photo-badge absolute grid size-7 place-items-center rounded-full bg-white transition-[opacity,scale] duration-200 ease-out motion-reduce:transition-none md:size-8',
											cornerClassNames[corner],
											showBadge ? 'scale-100 opacity-100' : 'scale-60 opacity-0',
										)}
									>
										<Plus className="size-3.5" strokeWidth={2.8} />
									</span>
								</span>
							</button>
						);
					})}
				</div>
				{/* The scattered photos cover the title, so it steps back for them */}
				<figcaption
					className={
						hideTitle
							? 'sr-only'
							: 'text-muted-foreground px-4 text-center text-sm transition-opacity duration-300 group-data-[stage=scatter]/gallery:opacity-0 motion-reduce:transition-none'
					}
				>
					{title}
				</figcaption>
			</figure>
			<PhotoGalleryDetail
				title={title}
				hideTitle={hideTitle}
				photos={cards}
				open={state.open}
				initialIndex={state.opened.index}
				sheet={state.opened.sheet}
				labels={labels}
				onClose={() => {
					hoverLockedRef.current = true;
					dispatch({ type: 'close' });
				}}
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					cardElementsRef.current[state.opened.index]?.focus();
				}}
			/>
		</>
	);
};
