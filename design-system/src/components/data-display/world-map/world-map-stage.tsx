'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowRight, Minus, Plus, RotateCcw } from 'lucide-react';
import NextImage from 'next/image';
import Link from 'next/link';
import {
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from 'react';
import { cn } from '../../../cn';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';
import { CountryFlag } from '../country-flag/country-flag';
import { type WorldMapFrame } from './world-map-geometry';
import { placeWorldMapPills, type WorldMapPillPlacement } from './world-map-layout';

// The colours of the land and of what lies on it, shared with the africa map so the two feel like siblings. Hovered
// countries mix `--map-tint` into their land, `--map-lift` fills the country the popup belongs to.
const stageVariants = cva(
	[
		'group/map relative w-full',
		'[--map-land:hsl(var(--background)/0.7)] [--map-line:hsl(var(--primary)/0.15)]',
		'[--map-tint:hsl(var(--primary))] [--map-hover:10%] [--map-shadow:hsl(var(--primary)/0.15)]',
		'[--map-highlight-from:hsl(var(--gradient-button-from))] [--map-highlight-to:hsl(var(--gradient-button-to))]',
		'[--map-highlight-opacity:1] [--map-line-hover:var(--map-line)]',
		'[--map-lift:hsl(var(--primary))] [--map-ring:hsl(var(--background))]',
	].join(' '),
	{
		variants: {
			appearance: {
				light: '',
				// The land is the satellite image below: only a hovered country shows its border
				satellite: [
					'[--map-land:transparent] [--map-line:transparent] [--map-line-hover:hsl(var(--background)/0.9)]',
					'[--map-tint:hsl(var(--background))] [--map-hover:14%] [--map-shadow:hsl(var(--primary)/0.3)]',
					'[--map-highlight-opacity:0.78]',
				].join(' '),
			},
		},
	},
);

export type WorldMapAppearance = NonNullable<VariantProps<typeof stageVariants>['appearance']>;
export type WorldMapDisplay = 'auto' | 'pills' | 'markers';
export type WorldMapPillContent = 'imageName' | 'image' | 'name';

export type WorldMapTexts = {
	zoomIn: string;
	zoomOut: string;
	zoomReset: string;
};

export type WorldMapStageEntry = {
	id: string;
	name: string;
	shortName?: string;
	detail?: string;
	image?: { src: string };
	imageShape: 'portrait' | 'logo';
	href?: string;
};

export type WorldMapStageGroup = {
	id: string;
	// Position in the coordinates of the geometry
	x: number;
	y: number;
	// The country the group lights up while active
	countryCode?: string;
	// Country name above the list of a combined card
	title?: string;
	// Accessible name of a cluster, such as `5 people`
	label?: string;
	entries: WorldMapStageEntry[];
};

export type WorldMapStageFilter = {
	id: string;
	label: string;
	// Absent on the unfiltered entry: the base `groups`, `countryGroups` and highlights stay
	groups?: WorldMapStageGroup[];
	countryGroups?: WorldMapStageGroup[];
	// Highlighted countries while this filter is active; absent keeps them all
	highlightCodes?: string[];
};

type WorldMapStageProps = {
	label: string;
	appearance: WorldMapAppearance;
	// The part of the map that is shown, in the coordinates of the shapes
	frame: WorldMapFrame;
	// The land goes on beyond the frame, which cuts it off
	cropped: boolean;
	// Countries drawn in the highlight colour
	highlights: { code: string; d: string }[];
	groups: WorldMapStageGroup[];
	// One card per country, opened by pointing at its land; a marker under the pointer still wins
	countryGroups?: WorldMapStageGroup[];
	// Buttons that narrow the map to one kind of entry; the first one is preselected
	filters?: WorldMapStageFilter[];
	displayMode: 'pills' | 'markers';
	pillContent: WorldMapPillContent;
	interactive: boolean;
	animated: boolean;
	navigation: boolean;
	stats?: { value: number; label: string }[];
	// BCP 47 locale the stats numbers are formatted in, so the server and the client agree
	locale?: string;
	texts: WorldMapTexts;
	// The land, drawn below the highlighted countries
	// Clouds and the like: above the land and highlights, below markers and pills, following the zoom
	overlay?: ReactNode;
	children: ReactNode;
};

type PopupState = {
	// Stays set while the popup fades out
	id: string | null;
	open: boolean;
	// The popup moves over from the previous group instead of appearing in place
	gliding: boolean;
	// The pointer left: the popup closes unless it comes back in time
	leaving: boolean;
};

type PopupAction = { type: 'show'; id: string } | { type: 'leave' } | { type: 'hide' };

const popupReducer = (state: PopupState, action: PopupAction): PopupState => {
	switch (action.type) {
		case 'show':
			return state.open && state.id === action.id && !state.leaving
				? state
				: { id: action.id, open: true, gliding: state.open, leaving: false };
		case 'leave':
			return state.open && !state.leaving ? { ...state, leaving: true } : state;
		case 'hide':
			return state.open ? { ...state, open: false, gliding: false, leaving: false } : state;
	}
};

type View = { scale: number; centerX: number; centerY: number };

// A marker catches the pointer within this many px
const HOVER_RADIUS = 16;
const TAP_RADIUS = 26;
// Long enough to move from a marker into its popup
const LEAVE_DELAY = 150;
const REVEAL_STAGGER = 70;
const POPUP_GAP = 16;
const VIEWPORT_MARGIN = 12;
// The popup opens below its marker instead of sliding under the site header
const HEADER_CLEARANCE = 96;
// Keeps the arrow of a shifted popup attached to the card despite its rounded corners
const ARROW_INSET = 14;
const ZOOM_STEP = 1.6;
const MAX_SCALE = 4;
// Share of the visible map that one press of an arrow key pans
const PAN_STEP = 0.2;
const PAN_DIRECTIONS: Partial<Record<string, { x: number; y: number }>> = {
	ArrowLeft: { x: -1, y: 0 },
	ArrowRight: { x: 1, y: 0 },
	ArrowUp: { x: 0, y: -1 },
	ArrowDown: { x: 0, y: 1 },
};
const PILL_MIN_WIDTH = 480;

const brandGradientClassName = 'bg-linear-to-br from-[hsl(var(--gradient-button-from))] to-[hsl(var(--gradient-button-to))]';

const controlClassName =
	'bg-card text-foreground shadow-card hover:shadow-raised focus-visible:ring-primary pointer-events-auto flex size-8 items-center justify-center rounded-full transition-shadow focus-visible:ring-2 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-40';

const isInPopup = (target: EventTarget) => target instanceof Element && target.closest('[data-popup]') !== null;

// Keeps the centre where the crop stays inside the frame: a stored centre past the edge would make the next
// drag run dead until it has caught up
const clampView = (frame: WorldMapFrame, view: View): View => {
	const halfWidth = frame.width / view.scale / 2;
	const halfHeight = frame.height / view.scale / 2;

	return {
		scale: view.scale,
		centerX: Math.max(frame.x + halfWidth, Math.min(view.centerX, frame.x + frame.width - halfWidth)),
		centerY: Math.max(frame.y + halfHeight, Math.min(view.centerY, frame.y + frame.height - halfHeight)),
	};
};

const toShownFrame = (frame: WorldMapFrame, view: View): WorldMapFrame => {
	const width = frame.width / view.scale;
	const height = frame.height / view.scale;
	const x = Math.max(frame.x, Math.min(view.centerX - width / 2, frame.x + frame.width - width));
	const y = Math.max(frame.y, Math.min(view.centerY - height / 2, frame.y + frame.height - height));

	return { x, y, width, height };
};

const toShare = (frame: WorldMapFrame, x: number, y: number) => ({
	left: (x - frame.x) / frame.width,
	top: (y - frame.y) / frame.height,
});

const isInFrame = (frame: WorldMapFrame, group: WorldMapStageGroup) => {
	const { left, top } = toShare(frame, group.x, group.y);

	return left >= -0.02 && left <= 1.02 && top >= -0.02 && top <= 1.02;
};

const entryInitial = (entry: WorldMapStageEntry) => entry.name.trim().charAt(0).toUpperCase();

const EntryImage = ({ entry, size }: { entry: WorldMapStageEntry; size: 'xs' | 'lg' }) => {
	if (entry.imageShape === 'logo') {
		return (
			<span
				className={cn(
					'bg-background outline-border/60 relative flex shrink-0 items-center justify-center overflow-hidden rounded-full outline-1 -outline-offset-1',
					size === 'xs' ? 'size-6' : 'size-9',
				)}
			>
				{entry.image ? (
					<NextImage
						src={entry.image.src}
						alt=""
						fill
						sizes={size === 'xs' ? '24px' : '36px'}
						className="object-contain p-0.5"
					/>
				) : (
					<span className="text-muted-foreground text-2xs font-medium">{entryInitial(entry)}</span>
				)}
			</span>
		);
	}

	return (
		<Avatar size={size}>
			{entry.image ? <AvatarImage src={entry.image.src} alt="" /> : null}
			<AvatarFallback tone="muted">{entryInitial(entry)}</AvatarFallback>
		</Avatar>
	);
};

export const WorldMapStage = ({
	label,
	appearance,
	frame,
	cropped,
	highlights,
	groups,
	countryGroups,
	filters,
	displayMode,
	pillContent,
	interactive,
	animated,
	navigation,
	stats,
	locale,
	texts,
	overlay,
	children,
}: WorldMapStageProps) => {
	const gradientId = useId();
	const stageRef = useRef<HTMLDivElement>(null);
	const revealRef = useRef<HTMLSpanElement>(null);
	const cardRef = useRef<HTMLDivElement>(null);
	const arrowRef = useRef<HTMLSpanElement>(null);
	const popupListRef = useRef<HTMLUListElement>(null);
	const pillNodesRef = useRef(new Map<string, HTMLElement>());
	const markerNodesRef = useRef(new Map<string, HTMLElement>());
	const pointerDownRef = useRef({ pointerType: 'mouse', x: 0, y: 0 });
	const panRef = useRef<{ startX: number; startY: number; view: View; moved: boolean } | null>(null);
	// A drag that panned the map must not count as a tap when it ends
	const suppressClickRef = useRef(false);
	const restoreFocusRef = useRef<string | null>(null);
	// Set while Escape hands the focus back to the trigger, whose focus handler would reopen the popup
	const suppressFocusOpenRef = useRef(false);
	const [popup, dispatch] = useReducer(popupReducer, { id: null, open: false, gliding: false, leaving: false });
	const [seen, setSeen] = useState(false);
	const revealed = !animated || seen;
	const [view, setView] = useState<View>({
		scale: 1,
		centerX: frame.x + frame.width / 2,
		centerY: frame.y + frame.height / 2,
	});
	const [stageSize, setStageSize] = useState<{ width: number; height: number } | null>(null);
	const [filterIndex, setFilterIndex] = useState(0);
	const [placements, setPlacements] = useState<Map<string, WorldMapPillPlacement> | null>(null);
	// Once the entrance is over, the pills drop their stagger delays, so relayouts respond at once
	const [settled, setSettled] = useState(!animated);

	const registerPill = (id: string, node: HTMLElement | null) => {
		if (node) {
			pillNodesRef.current.set(id, node);
		} else {
			pillNodesRef.current.delete(id);
		}
	};

	useEffect(() => {
		if (!revealed || settled) {
			return;
		}
		const timeout = setTimeout(() => setSettled(true), 2400);

		return () => clearTimeout(timeout);
	}, [revealed, settled]);

	// The crop of the frame the current zoom shows
	const shownFrame = useMemo(() => toShownFrame(frame, view), [frame, view]);
	const viewBox = `${shownFrame.x} ${shownFrame.y} ${shownFrame.width} ${shownFrame.height}`;
	const activeFilter = filters?.[filterIndex];
	const shownGroups = activeFilter?.groups ?? groups;
	const shownCountryGroups = (activeFilter?.groups ? activeFilter.countryGroups : countryGroups) ?? [];
	// Highlighted countries the active filter leaves out fade away; `null` keeps them all
	const fadedHighlights = activeFilter?.highlightCodes ? new Set(activeFilter.highlightCodes) : null;
	const shown = [...shownGroups, ...shownCountryGroups].find(({ id }) => id === popup.id) ?? shownGroups[0];
	// Zooming or panning can move the anchor out of view; hiding, not just masking, keeps the popup closed on the way back
	if (popup.open && shown && !isInFrame(shownFrame, shown)) {
		dispatch({ type: 'hide' });
	}
	const activeId = popup.open ? popup.id : null;
	const active = popup.open ? shown : undefined;
	const shownShare = shown ? toShare(shownFrame, shown.x, shown.y) : { left: 0, top: 0 };
	const zoomStyle = {
		width: `${view.scale * 100}%`,
		height: `${view.scale * 100}%`,
		left: `${(-(shownFrame.x - frame.x) / frame.width) * view.scale * 100}%`,
		top: `${(-(shownFrame.y - frame.y) / frame.height) * view.scale * 100}%`,
	};
	// On a small map the pills would smother the land: markers take over below this width
	const showPills = displayMode === 'pills' && (stageSize === null || stageSize.width >= PILL_MIN_WIDTH);
	const zoomed = view.scale > 1;

	useEffect(() => {
		if (!animated) {
			return;
		}
		const target = revealRef.current;
		if (!target) {
			return;
		}
		if (typeof IntersectionObserver === 'undefined') {
			setSeen(true);

			return;
		}
		const observer = new IntersectionObserver(([entry]) => {
			if (entry?.isIntersecting) {
				setSeen(true);
				observer.disconnect();
			}
		});
		observer.observe(target);

		return () => observer.disconnect();
	}, [animated]);

	useEffect(() => {
		if (!popup.leaving) {
			return;
		}
		const timeout = setTimeout(() => dispatch({ type: 'hide' }), LEAVE_DELAY);

		return () => clearTimeout(timeout);
	}, [popup.leaving]);

	// A tap outside of the map closes the popup that a tap opened
	useEffect(() => {
		if (!popup.open) {
			return;
		}
		const onPointerDown = (event: globalThis.PointerEvent) => {
			if (event.target instanceof Node && !stageRef.current?.contains(event.target)) {
				dispatch({ type: 'hide' });
			}
		};
		document.addEventListener('pointerdown', onPointerDown);

		return () => document.removeEventListener('pointerdown', onPointerDown);
	}, [popup.open]);

	// Watches the rendered size: the pill layout works in px, so it depends on it
	useEffect(() => {
		const stage = stageRef.current;
		if (!stage || typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(([entry]) => {
			const box = entry?.contentRect;
			if (box?.width) {
				setStageSize((size) =>
					size?.width === box.width && size?.height === box.height ? size : { width: box.width, height: box.height },
				);
			}
		});
		observer.observe(stage);

		return () => observer.disconnect();
	}, []);

	// Lays the pills out around their anchors once their rendered sizes are known
	useLayoutEffect(() => {
		if (!showPills || !stageSize) {
			return;
		}
		const visible = shownGroups.filter((group) => isInFrame(shownFrame, group));
		const inputs = visible.map((group) => {
			const pill = pillNodesRef.current.get(group.id);
			const { left, top } = toShare(shownFrame, group.x, group.y);

			return {
				x: left * stageSize.width,
				y: top * stageSize.height,
				width: pill?.offsetWidth ?? 0,
				height: pill?.offsetHeight ?? 0,
			};
		});
		const placed = placeWorldMapPills(inputs, stageSize);
		setPlacements(new Map(visible.map((group, index) => [group.id, placed[index] ?? { rect: null, displaced: false }])));
	}, [showPills, stageSize, shownGroups, pillContent, shownFrame]);

	// A second tap on a pill closes its popup, so the popup must leave the pill uncovered. A single linked entry may be
	// covered: there, a tap on the pill and one on the popup follow the same link
	const tapFollowsLink = shown?.entries.length === 1 && shown.entries[0]?.href;
	const shownPill = showPills && shown && !tapFollowsLink ? placements?.get(shown.id)?.rect : undefined;
	const pillTop = shownPill?.y;
	const pillBottom = shownPill ? shownPill.y + shownPill.height : undefined;

	// Keeps the popup inside the viewport: it shifts sideways while its arrow stays on the marker, and it opens below
	// the marker when there is no room above
	useLayoutEffect(() => {
		const stage = stageRef.current;
		const card = cardRef.current;
		const arrow = arrowRef.current;
		if (!stage || !card || !arrow || !popup.open) {
			return;
		}
		const place = () => {
			const stageRect = stage.getBoundingClientRect();
			const anchorX = stageRect.left + shownShare.left * stageRect.width;
			const markerY = shownShare.top * stageRect.height;
			const gapAbove = POPUP_GAP + Math.max(0, markerY - (pillTop ?? markerY));
			const gapBelow = POPUP_GAP + Math.max(0, (pillBottom ?? markerY) - markerY);
			const halfWidth = card.offsetWidth / 2;
			const overflowLeft = VIEWPORT_MARGIN + halfWidth - anchorX;
			const overflowRight = document.documentElement.clientWidth - VIEWPORT_MARGIN - halfWidth - anchorX;
			const shift = Math.max(overflowLeft, Math.min(0, overflowRight));
			// Right at the edge of the viewport the arrow stops short of the marker rather than leaving the card
			const maxArrowShift = Math.max(0, halfWidth - ARROW_INSET);
			const arrowShift = Math.min(maxArrowShift, Math.max(-maxArrowShift, shift));
			const below = stageRect.top + markerY - gapAbove - card.offsetHeight < HEADER_CLEARANCE;

			card.style.translate = `calc(-50% + ${shift}px) ${below ? `${gapBelow}px` : `calc(-100% - ${gapAbove}px)`}`;
			card.style.transformOrigin = `calc(50% - ${arrowShift}px) ${below ? '0%' : '100%'}`;
			arrow.style.translate = `calc(-50% - ${arrowShift}px) ${below ? '-50%' : '50%'}`;
			arrow.style.top = below ? '0' : 'auto';
			arrow.style.bottom = below ? 'auto' : '0';
		};
		place();
		// The viewport can also narrow while the map keeps its size
		window.addEventListener('resize', place);

		return () => window.removeEventListener('resize', place);
	}, [popup.open, shown?.id, shownShare.left, shownShare.top, pillTop, pillBottom, stageSize]);

	// The marker or pill under the pointer wins, then the nearest marker within `radius`, then the country card of the
	// country under the pointer
	const resolveId = (target: EventTarget, clientX: number, clientY: number, radius: number) => {
		const element = target instanceof Element ? target : null;
		const direct = element?.closest('[data-group]')?.getAttribute('data-group');
		if (direct) {
			return direct;
		}
		const stageRect = stageRef.current?.getBoundingClientRect();
		if (!stageRect) {
			return null;
		}
		const nearest = shownGroups.reduce<{ id: string | null; distance: number }>(
			(best, group) => {
				if (!isInFrame(shownFrame, group)) {
					return best;
				}
				const { left, top } = toShare(shownFrame, group.x, group.y);
				const distance = Math.hypot(
					stageRect.left + left * stageRect.width - clientX,
					stageRect.top + top * stageRect.height - clientY,
				);

				return distance < best.distance ? { id: group.id, distance } : best;
			},
			{ id: null, distance: radius },
		);
		if (nearest.id) {
			return nearest.id;
		}
		const code = element?.closest('[data-country]')?.getAttribute('data-country');
		if (!code) {
			return null;
		}

		return shownCountryGroups.find((group) => group.countryCode === code && isInFrame(shownFrame, group))?.id ?? null;
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!interactive) {
			return;
		}
		const pan = panRef.current;
		if (pan) {
			const stageRect = stageRef.current?.getBoundingClientRect();
			if (!stageRect) {
				return;
			}
			const deltaX = ((event.clientX - pan.startX) / stageRect.width) * (frame.width / pan.view.scale);
			const deltaY = ((event.clientY - pan.startY) / stageRect.height) * (frame.height / pan.view.scale);
			if (Math.hypot(event.clientX - pan.startX, event.clientY - pan.startY) > 8) {
				pan.moved = true;
			}
			setView(clampView(frame, { ...pan.view, centerX: pan.view.centerX - deltaX, centerY: pan.view.centerY - deltaY }));

			return;
		}
		if (event.pointerType === 'touch') {
			return;
		}
		const id = isInPopup(event.target) ? activeId : resolveId(event.target, event.clientX, event.clientY, HOVER_RADIUS);
		// While the keyboard reads the popup, the pointer resting on open water must not close it
		if (!id && popupHasFocus()) {
			return;
		}
		dispatch(id ? { type: 'show', id } : { type: 'leave' });
	};

	// Touch has no hover: the first tap on a marker opens its popup, the second one follows its link
	const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
		if (!interactive) {
			return;
		}
		if (suppressClickRef.current) {
			suppressClickRef.current = false;
			event.preventDefault();

			return;
		}
		const { pointerType, x, y } = pointerDownRef.current;
		// Browsers move the click of a tap towards the middle of a nearby link; the pointer event has the touched spot
		const target = document.elementFromPoint(x, y);
		// Keyboard and scripted clicks have no detail and go straight to the link
		if (pointerType !== 'touch' || event.detail === 0 || !target || isInPopup(target)) {
			return;
		}
		// A tap on a control such as a zoom button must not hit-test markers near it
		const control = target.closest('a, button');
		if (control && !control.hasAttribute('data-group')) {
			return;
		}
		const id = resolveId(target, x, y, TAP_RADIUS);
		const group = [...shownGroups, ...shownCountryGroups].find((candidate) => candidate.id === id);
		if (!group) {
			dispatch({ type: 'hide' });

			return;
		}
		const [only] = group.entries;
		const follow = group.id === activeId && group.entries.length === 1 && only?.href;
		if (!follow) {
			event.preventDefault();
			dispatch(group.id === activeId ? { type: 'hide' } : { type: 'show', id: group.id });
		}
	};

	const popupHasFocus = () => cardRef.current?.contains(document.activeElement) ?? false;

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === 'Escape') {
			dispatch({ type: 'hide' });
			const restore = restoreFocusRef.current;
			if (restore) {
				suppressFocusOpenRef.current = true;
				// A pill without a place is registered too, but only its marker can take the focus
				const trigger = markerNodesRef.current.get(restore) ?? pillNodesRef.current.get(restore);
				if (trigger) {
					trigger.focus();
				} else {
					// A country card has no trigger of its own, so the map takes the focus
					stageRef.current?.focus({ preventScroll: true });
				}
				suppressFocusOpenRef.current = false;
				restoreFocusRef.current = null;
			}

			return;
		}
		// The arrow keys pan the zoomed map, like dragging does; inside the popup they keep scrolling its list
		const direction = PAN_DIRECTIONS[event.key];
		const hasModifier = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
		if (!direction || !zoomed || !navigation || hasModifier || isInPopup(event.target)) {
			return;
		}
		event.preventDefault();
		dispatch({ type: 'hide' });
		setView((current) =>
			clampView(frame, {
				...current,
				centerX: current.centerX + (direction.x * PAN_STEP * frame.width) / current.scale,
				centerY: current.centerY + (direction.y * PAN_STEP * frame.height) / current.scale,
			}),
		);
		// A focused marker that leaves the view is removed; the map takes the focus over, so the next key still pans
		requestAnimationFrame(() => {
			if (document.activeElement === document.body) {
				stageRef.current?.focus({ preventScroll: true });
			}
		});
	};

	// Only keyboard focus opens the popup: a tap focuses the marker too, just before the click that follows
	const handleGroupFocus = (event: FocusEvent<HTMLElement>, id: string) => {
		// Escape hands the focus back to the trigger; reopening then would undo the Escape
		if (suppressFocusOpenRef.current) {
			return;
		}
		// Escape on this marker must not jump back to a cluster opened earlier
		restoreFocusRef.current = null;
		if (event.currentTarget.matches(':focus-visible')) {
			dispatch({ type: 'show', id });
		}
	};

	// Focus moving into the popup keeps it open, like the pointer resting on it
	const handleGroupBlur = (event: FocusEvent<HTMLElement>) => {
		if (event.relatedTarget && isInPopup(event.relatedTarget)) {
			return;
		}
		dispatch({ type: 'leave' });
	};

	// Opening a cluster with the keyboard moves the focus into its list, like a small dialog
	const handleClusterOpen = (event: MouseEvent<HTMLElement>, group: WorldMapStageGroup) => {
		// A tap already toggled the popup in the capture phase; reopening here would undo its hide
		if (event.defaultPrevented) {
			return;
		}
		if (group.entries.length === 1) {
			// Enter and Space reopen a popup that Escape closed while the marker keeps the focus
			if (event.detail === 0) {
				dispatch({ type: 'show', id: group.id });
			}

			return;
		}
		dispatch({ type: 'show', id: group.id });
		if (event.detail === 0) {
			restoreFocusRef.current = group.id;
			requestAnimationFrame(() => {
				const list = popupListRef.current;
				(list?.querySelector<HTMLElement>('a, button') ?? list)?.focus();
			});
		}
	};

	const zoomTo = (scale: number) => {
		const next = Math.max(1, Math.min(MAX_SCALE, scale));
		setView((current) =>
			clampView(frame, {
				scale: next,
				centerX: next === 1 ? frame.x + frame.width / 2 : current.centerX,
				centerY: next === 1 ? frame.y + frame.height / 2 : current.centerY,
			}),
		);
	};

	// A double click zooms in a step, keeping the clicked spot under the pointer
	const handleDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
		const stageRect = stageRef.current?.getBoundingClientRect();
		const onInteractive = event.target instanceof Element && event.target.closest('a, button, [data-popup]');
		if (!navigation || view.scale >= MAX_SCALE || onInteractive || !stageRect) {
			return;
		}
		const shareX = (event.clientX - stageRect.left) / stageRect.width;
		const shareY = (event.clientY - stageRect.top) / stageRect.height;
		const pointX = shownFrame.x + shareX * shownFrame.width;
		const pointY = shownFrame.y + shareY * shownFrame.height;
		const scale = Math.min(MAX_SCALE, view.scale * ZOOM_STEP);
		setView(
			clampView(frame, {
				scale,
				centerX: pointX + (0.5 - shareX) * (frame.width / scale),
				centerY: pointY + (0.5 - shareY) * (frame.height / scale),
			}),
		);
	};

	const popupContent = shown ? (
		shown.entries.length === 1 && shown.entries[0] ? (
			<SingleCard entry={shown.entries[0]} />
		) : (
			<div className="flex max-h-64 w-60 flex-col">
				{shown.title || shown.label ? (
					<div className="flex items-center gap-2 px-1.5 pt-0.5 pb-2">
						{/* As tall as the two text lines together, like the portraits in the list below */}
						{shown.title && shown.countryCode ? <CountryFlag country={shown.countryCode} size="lg" decorative /> : null}
						<div className="min-w-0">
							{shown.title ? (
								<p className="text-foreground truncate text-sm leading-tight font-semibold">{shown.title}</p>
							) : null}
							{shown.label ? <p className="text-muted-foreground text-xs font-medium">{shown.label}</p> : null}
						</div>
					</div>
				) : null}
				<ul
					ref={popupListRef}
					role="list"
					// Without links the list itself takes the focus, so the arrow keys can scroll it
					tabIndex={shown.entries.some(({ href }) => href) ? undefined : -1}
					className="focus-visible:ring-primary overflow-y-auto overscroll-contain rounded-xl pr-1 focus-visible:ring-2 focus-visible:outline-hidden"
				>
					{shown.entries.map((entry) => {
						const row = (
							<>
								<EntryImage entry={entry} size="xs" />
								<span className="flex min-w-0 flex-col text-left">
									<span className="text-foreground truncate text-sm leading-tight font-medium">{entry.name}</span>
									{entry.detail ? (
										<span className="text-muted-foreground truncate text-xs leading-tight">{entry.detail}</span>
									) : null}
								</span>
							</>
						);

						return (
							<li key={entry.id}>
								{entry.href ? (
									<Link
										href={entry.href}
										className="hover:bg-muted focus-visible:ring-primary flex items-center gap-2 rounded-xl p-1.5 focus-visible:ring-2 focus-visible:outline-hidden"
									>
										{row}
									</Link>
								) : (
									<span className="flex items-center gap-2 p-1.5">{row}</span>
								)}
							</li>
						);
					})}
				</ul>
			</div>
		)
	) : null;

	return (
		<>
			<div
				ref={stageRef}
				role="group"
				aria-label={label}
				tabIndex={-1}
				data-revealed={revealed}
				// While zoomed, the browser must leave touch moves to the pan; at scale 1 the page scrolls as usual
				className={cn(stageVariants({ appearance }), zoomed && 'touch-none')}
				style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
				onMouseDown={(event) => {
					// A double click would select the map and tint it with the selection colour
					if (event.detail > 1 && !isInPopup(event.target)) {
						event.preventDefault();
					}
				}}
				onPointerDown={(event) => {
					pointerDownRef.current = { pointerType: event.pointerType, x: event.clientX, y: event.clientY };
					// Dragging pans the zoomed map, with a finger too, except when it starts on a pill, a control or the popup
					const onInteractive =
						event.target instanceof Element && event.target.closest('a, button, [data-popup], [data-group]');
					if (zoomed && interactive && !onInteractive) {
						panRef.current = { startX: event.clientX, startY: event.clientY, view, moved: false };
						event.currentTarget.setPointerCapture(event.pointerId);
					}
				}}
				onPointerUp={() => {
					suppressClickRef.current = panRef.current?.moved ?? false;
					panRef.current = null;
				}}
				onPointerCancel={() => {
					panRef.current = null;
				}}
				onPointerMove={handlePointerMove}
				onPointerLeave={(event) => {
					// While the keyboard reads the popup, the pointer leaving the map must not close it
					if (event.pointerType !== 'touch' && !popupHasFocus()) {
						dispatch({ type: 'leave' });
					}
				}}
				onClickCapture={handleClickCapture}
				onDoubleClick={handleDoubleClick}
				onKeyDown={handleKeyDown}
			>
				{/* The map reveals itself once this band is in view */}
				<span ref={revealRef} className="pointer-events-none absolute inset-x-0 top-[35%] bottom-[35%]" aria-hidden />
				<div
					className={cn('absolute inset-0', (cropped || zoomed) && 'overflow-hidden rounded-3xl', zoomed && 'cursor-grab')}
				>
					{/* The land is rendered on the server with the full frame; zooming shows a crop of it */}
					<div className="absolute" style={zoomStyle}>
						{children}
					</div>

					{/* The highlighted countries, revealing west to east */}
					<svg viewBox={viewBox} className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
						<defs>
							<linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
								<stop offset="0" className="[stop-color:var(--map-highlight-from)]" />
								<stop offset="1" className="[stop-color:var(--map-highlight-to)]" />
							</linearGradient>
						</defs>
						<g className="stroke-background stroke-1 [fill-rule:evenodd] [stroke-linejoin:round]">
							{highlights.map((highlight, index) => (
								<path
									key={highlight.code}
									d={highlight.d}
									fill={`url(#${gradientId})`}
									className="origin-center scale-90 opacity-0 transition-[opacity,scale] duration-700 ease-out [fill-opacity:var(--map-highlight-opacity)] [vector-effect:non-scaling-stroke] transform-fill group-data-[revealed=true]/map:scale-100 group-data-[revealed=true]/map:opacity-100 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none [@media(scripting:none)]:scale-100 [@media(scripting:none)]:opacity-100"
									style={{
										transitionDelay: settled ? '0ms' : `${Math.min(index * REVEAL_STAGGER, 1400)}ms`,
										// Inline, so it wins over the reveal classes while a filter fades the country out
										opacity: fadedHighlights !== null && !fadedHighlights.has(highlight.code) ? 0 : undefined,
									}}
								/>
							))}
						</g>
					</svg>

					{overlay ? (
						// Drifts above the land and the highlights, below the markers, and follows the zoom like the land
						<div className="pointer-events-none absolute" style={zoomStyle}>
							{overlay}
						</div>
					) : null}

					{/* The lifted copy of the active country, above every other shape */}
					<svg
						viewBox={viewBox}
						className="pointer-events-none absolute inset-0 size-full overflow-visible drop-shadow-lg"
						aria-hidden
					>
						{highlights.map((highlight) => (
							<g
								key={highlight.code}
								data-active={highlight.code === active?.countryCode}
								className="group/lift opacity-0 transition-opacity duration-200 [fill-rule:evenodd] [stroke-linejoin:round] data-[active=true]:opacity-100 motion-reduce:transition-none [&>path]:transition-[stroke-width] [&>path]:duration-300 [&>path]:ease-out [&>path]:[vector-effect:non-scaling-stroke]"
							>
								<path
									d={highlight.d}
									className="fill-background stroke-background stroke-0 group-data-[active=true]/lift:stroke-[9px]"
								/>
								<path
									d={highlight.d}
									className="fill-(--map-lift) stroke-(--map-lift) stroke-0 group-data-[active=true]/lift:stroke-[5px]"
								/>
							</g>
						))}
					</svg>

					{/* Slender lines tying displaced pills to their spot on the map */}
					{showPills && stageSize ? (
						<svg
							width={stageSize.width}
							height={stageSize.height}
							className="pointer-events-none absolute inset-0"
							aria-hidden
						>
							{shownGroups.map((group) => {
								const placement = placements?.get(group.id);
								if (!placement?.rect || !placement.displaced) {
									return null;
								}
								const { left, top } = toShare(shownFrame, group.x, group.y);
								const anchorX = left * stageSize.width;
								const anchorY = top * stageSize.height;
								const pillX = placement.rect.x + placement.rect.width / 2;
								const pillY = placement.rect.y + placement.rect.height / 2;
								// The line bows a little, like the string of a held balloon
								const bend = (pillX - anchorX) * 0.2;

								return (
									<path
										key={group.id}
										d={`M${anchorX},${anchorY} Q${(anchorX + pillX) / 2 - bend},${(anchorY + pillY) / 2} ${pillX},${pillY}`}
										fill="none"
										data-active={group.id === activeId}
										className="stroke-primary/25 data-[active=true]:stroke-primary/50 stroke-1 transition-opacity duration-500 group-data-[revealed=false]/map:opacity-0"
									/>
								);
							})}
						</svg>
					) : null}
				</div>

				<ul role="list" className="pointer-events-none absolute inset-0">
					{shownGroups.map((group, index) => {
						if (!isInFrame(shownFrame, group)) {
							return null;
						}
						const isActive = group.id === activeId;
						const isCluster = group.entries.length > 1;
						const [only] = group.entries;
						// Screen readers get the detail with the name, as the popup that shows it is not announced
						const groupLabel = group.label ?? (only?.detail ? `${only.name}, ${only.detail}` : (only?.name ?? ''));
						const placement = placements?.get(group.id);
						const pillPlaced = Boolean(showPills && placement?.rect);
						const { left, top } = toShare(shownFrame, group.x, group.y);
						const revealDelay = `${Math.min(300 + index * REVEAL_STAGGER, 1800)}ms`;

						const marker =
							isCluster && !showPills ? (
								// A cluster without pills carries its count
								<span
									className={cn(
										'text-primary-foreground text-2xs relative flex size-5 scale-0 items-center justify-center rounded-full font-semibold ring-2 ring-(--map-ring) transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-[revealed=true]/map:scale-100 motion-reduce:scale-100 motion-reduce:transition-none [@media(scripting:none)]:scale-100',
										brandGradientClassName,
										isActive && 'scale-110',
									)}
									style={{ transitionDelay: revealDelay }}
									aria-hidden
								>
									{group.entries.length}
								</span>
							) : (
								<span
									className="relative flex size-2.5 scale-0 items-center justify-center transition-[scale] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-data-[revealed=true]/map:scale-100 motion-reduce:scale-100 motion-reduce:transition-none [@media(scripting:none)]:scale-100"
									style={{ transitionDelay: revealDelay }}
									aria-hidden
								>
									<span
										className={cn(
											'absolute inset-0 animate-ping rounded-full ring-2 ring-(--map-ring) [animation-duration:2.4s] motion-reduce:hidden',
											(isActive || pillPlaced || !animated) && 'hidden',
										)}
										style={{ animationDelay: `${(index % 7) * 400}ms` }}
									/>
									<span
										className={cn(
											'outline-primary/30 relative size-full rounded-full ring-2 ring-(--map-ring) outline-1 outline-offset-2 transition-[scale] duration-200 ease-out motion-reduce:transition-none',
											brandGradientClassName,
											isActive && 'scale-125',
										)}
									/>
								</span>
							);

						const markerClassName =
							'focus-visible:ring-primary focus-visible:ring-offset-background pointer-events-auto absolute flex size-6 -translate-1/2 items-center justify-center rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2';
						const markerPosition = { left: `${left * 100}%`, top: `${top * 100}%` };
						const setMarkerRef = (node: HTMLElement | null) => {
							if (node) {
								markerNodesRef.current.set(group.id, node);
							} else {
								markerNodesRef.current.delete(group.id);
							}
						};

						return (
							<li key={group.id}>
								<span className="absolute" style={markerPosition}>
									{/* With its pill placed, the marker turns decorative: the pill carries the name and the focus */}
									{!interactive || pillPlaced ? (
										<span className={cn(markerClassName, 'pointer-events-none')} aria-hidden>
											{marker}
										</span>
									) : !isCluster && only?.href ? (
										<Link
											href={only.href}
											aria-label={groupLabel}
											data-group={group.id}
											ref={setMarkerRef}
											className={markerClassName}
											onFocus={(event) => handleGroupFocus(event, group.id)}
											onBlur={handleGroupBlur}
										>
											{marker}
										</Link>
									) : (
										<button
											type="button"
											aria-label={groupLabel}
											aria-expanded={isCluster ? isActive : undefined}
											data-group={group.id}
											ref={setMarkerRef}
											className={markerClassName}
											onClick={(event) => handleClusterOpen(event, group)}
											onFocus={(event) => handleGroupFocus(event, group.id)}
											onBlur={handleGroupBlur}
										>
											{marker}
										</button>
									)}
								</span>

								{showPills ? (
									<Pill
										group={group}
										pillContent={pillContent}
										interactive={interactive}
										isActive={isActive}
										placement={placement}
										anchor={markerPosition}
										index={index}
										settled={settled}
										registerPill={registerPill}
										onOpen={handleClusterOpen}
										onFocus={handleGroupFocus}
										onLeave={handleGroupBlur}
									/>
								) : null}
							</li>
						);
					})}
				</ul>

				{/* Anchored at the bottom, with the reset button appearing on top: the other two never move */}
				{navigation ? (
					<div className="pointer-events-none absolute right-3 bottom-3 flex flex-col items-end gap-1.5">
						{zoomed ? (
							<button type="button" aria-label={texts.zoomReset} className={controlClassName} onClick={() => zoomTo(1)}>
								<RotateCcw className="size-4" aria-hidden />
							</button>
						) : null}
						<button
							type="button"
							aria-label={texts.zoomIn}
							className={controlClassName}
							disabled={view.scale >= MAX_SCALE}
							onClick={() => zoomTo(view.scale * ZOOM_STEP)}
						>
							<Plus className="size-4" aria-hidden />
						</button>
						<button
							type="button"
							aria-label={texts.zoomOut}
							className={controlClassName}
							disabled={!zoomed}
							onClick={() => zoomTo(view.scale / ZOOM_STEP)}
						>
							<Minus className="size-4" aria-hidden />
						</button>
					</div>
				) : null}

				{shown && interactive ? (
					<div
						className={cn(
							'pointer-events-none absolute z-20',
							popup.gliding && 'transition-[left,top] duration-300 ease-out motion-reduce:transition-none',
						)}
						style={{ left: `${shownShare.left * 100}%`, top: `${shownShare.top * 100}%` }}
					>
						<div
							ref={cardRef}
							data-popup
							data-open={popup.open}
							// However the popup was opened, Escape inside it returns the focus to its trigger
							onFocus={() => {
								restoreFocusRef.current = shown.id;
							}}
							// Tabbing out of the popup closes it; moving between its own links does not
							onBlur={(event) => {
								if (!(event.relatedTarget && isInPopup(event.relatedTarget))) {
									restoreFocusRef.current = null;
									dispatch({ type: 'leave' });
								}
							}}
							role={shown.entries.length > 1 ? 'dialog' : undefined}
							aria-label={
								shown.entries.length > 1 ? [shown.title, shown.label].filter(Boolean).join(', ') || undefined : undefined
							}
							className={cn(
								'invisible absolute top-0 left-0 w-max max-w-[min(18rem,calc(100vw-1.5rem))] scale-90 opacity-0 duration-200 ease-out data-[open=true]:pointer-events-auto data-[open=true]:visible data-[open=true]:scale-100 data-[open=true]:opacity-100 motion-reduce:transition-none',
								popup.gliding ? 'transition-[opacity,scale,visibility,translate]' : 'transition-[opacity,scale,visibility]',
							)}
						>
							{shown.entries.length === 1 && shown.entries[0]?.href ? (
								<Link
									href={shown.entries[0].href}
									tabIndex={-1}
									className="group/card bg-popover shadow-raised relative z-10 flex items-center gap-3 rounded-4xl p-1.5 pr-2"
								>
									{popupContent}
								</Link>
							) : (
								<div
									className={cn(
										'bg-popover shadow-raised relative z-10',
										shown.entries.length === 1 ? 'flex items-center gap-3 rounded-4xl p-1.5 pr-5' : 'rounded-3xl p-3',
									)}
								>
									{popupContent}
								</div>
							)}
							<span ref={arrowRef} className="bg-popover absolute left-1/2 size-3 rotate-45 rounded-xs" aria-hidden />
						</div>
					</div>
				) : null}
			</div>

			{/* Below the map rather than on it, so the control never covers the land */}
			{interactive && filters && filters.length > 1 ? (
				<div className="mt-5 flex justify-center">
					<div className="bg-card shadow-card flex items-center gap-1 rounded-full p-1.5">
						{filters.map((filter, index) => (
							<button
								key={filter.id}
								type="button"
								aria-pressed={index === filterIndex}
								className={cn(
									'focus-visible:ring-primary rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:ring-2 focus-visible:outline-hidden motion-reduce:transition-none',
									index === filterIndex
										? cn('text-primary-foreground', brandGradientClassName)
										: 'text-muted-foreground hover:text-foreground',
								)}
								onClick={() => {
									setFilterIndex(index);
									dispatch({ type: 'hide' });
								}}
							>
								{filter.label}
							</button>
						))}
					</div>
				</div>
			) : null}

			{stats && stats.length > 0 ? (
				<WorldMapStats stats={stats} animated={animated} revealed={revealed} locale={locale} />
			) : null}
		</>
	);
};

const SingleCard = ({ entry }: { entry: WorldMapStageEntry }) => (
	<>
		<EntryImage entry={entry} size="lg" />
		<span key={entry.id} className="animate-in fade-in flex min-w-0 flex-col duration-300 motion-reduce:animate-none">
			<span className="text-foreground text-base leading-tight font-bold text-balance">{entry.name}</span>
			{entry.detail ? <span className="text-muted-foreground text-xs leading-tight">{entry.detail}</span> : null}
		</span>
		{entry.href ? (
			<span
				className={cn(
					'text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full',
					brandGradientClassName,
				)}
			>
				<ArrowRight
					className="size-4 transition-transform duration-200 group-hover/card:translate-x-0.5 motion-reduce:transition-none"
					aria-hidden
				/>
			</span>
		) : null}
	</>
);

type PillProps = {
	group: WorldMapStageGroup;
	pillContent: WorldMapPillContent;
	interactive: boolean;
	isActive: boolean;
	placement: WorldMapPillPlacement | undefined;
	// Percentage position of the group's anchor: where the pill sits before the layout has run
	anchor: { left: string; top: string };
	index: number;
	settled: boolean;
	registerPill: (id: string, node: HTMLElement | null) => void;
	onOpen: (event: MouseEvent<HTMLElement>, group: WorldMapStageGroup) => void;
	onFocus: (event: FocusEvent<HTMLElement>, id: string) => void;
	onLeave: (event: FocusEvent<HTMLElement>) => void;
};

const Pill = ({
	group,
	pillContent,
	interactive,
	isActive,
	placement,
	anchor,
	index,
	settled,
	registerPill,
	onOpen,
	onFocus,
	onLeave,
}: PillProps) => {
	const isCluster = group.entries.length > 1;
	const [only] = group.entries;
	const showText = pillContent !== 'image' || isCluster;
	const text = isCluster ? `+${group.entries.length}` : (only?.shortName ?? only?.name);
	const rect = placement?.rect ?? null;
	const faces = isCluster ? group.entries.slice(0, 3) : only ? [only] : [];

	const content = (
		<>
			{pillContent !== 'name' || isCluster ? (
				<span className="flex shrink-0 -space-x-2">
					{faces.map((entry) => (
						<span key={entry.id} className="ring-card rounded-full ring-2">
							<EntryImage entry={entry} size="xs" />
						</span>
					))}
				</span>
			) : null}
			{showText && text ? (
				<span className="text-foreground max-w-32 truncate text-xs leading-none font-medium">{text}</span>
			) : null}
		</>
	);

	const pillClassName = cn(
		'bg-card shadow-card flex items-center rounded-full p-1',
		showText && text && 'gap-1.5 pr-2.5',
		'transition-shadow duration-300 ease-out motion-reduce:transition-none',
		'hover:shadow-raised focus-visible:ring-primary focus-visible:ring-2 focus-visible:outline-hidden',
		isActive && 'shadow-raised',
	);
	const body =
		!interactive || !rect ? (
			<span ref={(node) => registerPill(group.id, node)} className={pillClassName} aria-hidden={!rect}>
				{content}
			</span>
		) : !isCluster && only?.href ? (
			<Link
				href={only.href}
				ref={(node) => registerPill(group.id, node)}
				data-group={group.id}
				aria-label={only.detail ? `${only.name}, ${only.detail}` : only.name}
				className={pillClassName}
				onFocus={(event) => onFocus(event, group.id)}
				onBlur={onLeave}
			>
				{content}
			</Link>
		) : (
			<button
				type="button"
				ref={(node) => registerPill(group.id, node)}
				data-group={group.id}
				aria-label={group.label ?? only?.name}
				aria-expanded={isCluster ? isActive : undefined}
				className={pillClassName}
				onClick={(event) => onOpen(event, group)}
				onFocus={(event) => onFocus(event, group.id)}
				onBlur={onLeave}
			>
				{content}
			</button>
		);

	return (
		<span
			className={cn(
				'absolute transition-[left,top,opacity] duration-300 ease-out motion-reduce:transition-none',
				isActive ? 'z-10' : 'z-0 focus-within:z-10 hover:z-10',
				rect
					? 'pointer-events-auto opacity-0 group-data-[revealed=true]/map:opacity-100'
					: // Before the layout runs, the pill sits hidden on its anchor, where no-script browsers also show it
						'pointer-events-none -translate-1/2 opacity-0 [@media(scripting:none)]:opacity-100',
			)}
			style={
				rect
					? { left: rect.x, top: rect.y, transitionDelay: settled ? undefined : `${Math.min(400 + index * 50, 1600)}ms` }
					: anchor
			}
		>
			{body}
		</span>
	);
};

const WorldMapStats = ({
	stats,
	animated,
	revealed,
	locale,
}: {
	stats: { value: number; label: string }[];
	animated: boolean;
	revealed: boolean;
	locale?: string;
}) => {
	// Server-rendered markup shows the final numbers, so they stay correct without JavaScript
	const [progress, setProgress] = useState(1);
	const startedRef = useRef(false);

	useEffect(() => {
		if (!animated || !revealed || startedRef.current) {
			return;
		}
		startedRef.current = true;
		if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return;
		}
		const start = performance.now();
		const duration = 1100;
		let raf = 0;
		const tick = (now: number) => {
			const t = Math.min(1, (now - start) / duration);
			// Ease out, so the last numbers settle gently
			setProgress(1 - (1 - t) ** 3);
			if (t < 1) {
				raf = requestAnimationFrame(tick);
			}
		};
		setProgress(0);
		raf = requestAnimationFrame(tick);

		return () => {
			cancelAnimationFrame(raf);
			// Stopped halfway, the counters must not stay on reduced numbers
			setProgress(1);
		};
	}, [animated, revealed]);

	return (
		<dl className="mt-6 flex flex-wrap items-baseline justify-center gap-x-10 gap-y-3">
			{stats.map((stat) => (
				<div key={stat.label} className="flex flex-col-reverse items-center">
					<dt className="text-muted-foreground text-sm">{stat.label}</dt>
					<dd className="text-foreground text-3xl font-medium tabular-nums">
						{formatStat(Math.round(stat.value * progress), locale)}
					</dd>
				</div>
			))}
		</dl>
	);
};

const formatStat = (value: number, locale?: string) => (locale ? value.toLocaleString(locale) : String(value));
