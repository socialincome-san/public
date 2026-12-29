'use client';

import { Calendar, ChevronLeft, ChevronRight, Crown } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, type RefObject, Suspense, useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { Button } from '../../actions/button/button';
import { Dialog, DialogContent } from '../../overlays/dialog/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { AvatarStack } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import {
	eventAddress,
	type EventCardEvent,
	type EventCardLabels,
	EventDetails,
	eventFallbackClassName,
	type EventTag,
	isEventInAddress,
} from './event-details';

export type { EventCardEvent, EventCardLabels };

const MAX_FACES = 3;

const focusRingClassName =
	'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden';

type FormatProps = {
	event: EventCardEvent;
	labels: EventCardLabels;
	onOpen: () => void;
	/** Opens the details at the photos, all of them shown. */
	onOpenPhotos: () => void;
	triggerRef: RefObject<HTMLButtonElement | null>;
};

const facesOf = (event: EventCardEvent) => {
	const withPhoto = event.people.filter((person) => person.imageSrc);

	return [...withPhoto.filter((person) => person.winner), ...withPhoto.filter((person) => !person.winner)]
		.slice(0, MAX_FACES)
		.map((person) => ({
			name: [person.firstName, person.lastName].filter(Boolean).join(' '),
			imageSrc: person.imageSrc,
			nameIcon: person.winner ? <Crown aria-hidden /> : undefined,
		}));
};

const withPhotosTag = (event: EventCardEvent): EventTag[] =>
	event.photosTitle ? [...event.tags, { label: event.photosTitle }] : event.tags;

// The faces, the badges and the note in one line, or nothing: an event without any leaves no gap
const footOf = (event: EventCardEvent, size: 'default' | 'lg', tags: EventTag[]) => {
	const faces = facesOf(event);

	return {
		faces:
			faces.length > 0 ? (
				<AvatarStack
					people={faces}
					moreCount={event.people.length - faces.length}
					moreLabel={event.showAllPeopleLabel}
					size={size}
					ring="none"
					showNamesOnHover
				/>
			) : null,
		tags: tags.map(({ label, hint }) => {
			const badge = (
				<span className="flex shrink-0">
					<Badge variant="tint">{label}</Badge>
				</span>
			);

			return hint ? (
				<Tooltip key={label}>
					<TooltipTrigger asChild hoverOnly>
						{badge}
					</TooltipTrigger>
					<TooltipContent>{hint}</TooltipContent>
				</Tooltip>
			) : (
				<Fragment key={label}>{badge}</Fragment>
			);
		}),
		note: event.note ? <span className="min-w-0 truncate">{event.note}</span> : null,
		isEmpty: faces.length === 0 && tags.length === 0 && !event.note,
	};
};

// Between the phone and the three columns the card is wide enough for two: the month follows the day on its line,
// the badges move up beside the date and the buttons beside the title, so `contents` lifts them out of their
// wrappers into the grid of the card
const midWidth = {
	card: '@xl:@max-3xl:grid-cols-[minmax(0,1fr)_fit-content(40%)]',
	unwrap: '@xl:@max-3xl:contents',
	date: '@xl:@max-3xl:col-start-1 @xl:@max-3xl:row-start-2 @xl:@max-3xl:flex-row @xl:@max-3xl:flex-wrap @xl:@max-3xl:items-baseline @xl:@max-3xl:gap-x-4',
	month: '@xl:@max-3xl:mt-0',
	texts: '@xl:@max-3xl:col-start-1 @xl:@max-3xl:row-start-3 @xl:@max-3xl:px-3 @xl:@max-3xl:pt-5 @xl:@max-3xl:pb-3',
	foot: '@xl:@max-3xl:col-start-2 @xl:@max-3xl:row-start-2 @xl:@max-3xl:flex-wrap @xl:@max-3xl:justify-end @xl:@max-3xl:self-start @xl:@max-3xl:px-3 @xl:@max-3xl:pt-7',
	actions:
		'@xl:@max-3xl:col-start-2 @xl:@max-3xl:row-start-3 @xl:@max-3xl:justify-end @xl:@max-3xl:self-end @xl:@max-3xl:px-3 @xl:@max-3xl:pb-3',
	photo: '@xl:@max-3xl:col-span-2 @xl:@max-3xl:row-start-1',
};

// At an end of the strip the button only fades out: disabled or hidden it would drop the focus of the keyboard
const photoStepClassName = `bg-card/80 text-foreground absolute top-1/2 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full backdrop-blur-sm aria-disabled:pointer-events-none aria-disabled:opacity-0 aria-disabled:focus-visible:opacity-60 [&_svg]:size-4.5 ${focusRingClassName}`;

/** The photo of the wide card. With photos of the event it is a strip to swipe through, the cover first. */
const WidePhotos = ({ event, labels, onOpenPhotos }: Pick<FormatProps, 'event' | 'labels' | 'onOpenPhotos'>) => {
	const stripRef = useRef<HTMLDivElement>(null);
	const [index, setIndex] = useState(0);
	// Whoever looks through the photos is offered all of them
	const [moved, setMoved] = useState(false);
	const slides = [
		...(event.image ? [{ id: 'cover', src: event.image.src, alt: event.image.alt }] : []),
		...event.photos
			.filter(({ id }) => id !== event.image?.photoId)
			.map(({ id, src, detailSrc, alt }) => ({ id, src: detailSrc ?? src, alt })),
	];
	const step = (by: 1 | -1) => {
		const strip = stripRef.current;
		strip?.scrollBy({ left: by * strip.clientWidth });
	};
	const imageOf = ({ id, src, alt }: (typeof slides)[number]) => (
		<Image key={id} src={src} alt={alt} fill sizes="(min-width: 64rem) 520px, 100vw" className="object-cover" />
	);

	const badge = event.photosTitle ? (
		<span className="absolute top-3.5 right-3.5 flex">
			{moved ? (
				<Button type="button" variant="outline" size="sm" onClick={onOpenPhotos}>
					{event.showAllPhotosLabel}
				</Button>
			) : (
				<Badge variant="frosted" size="lg">
					{event.photosTitle}
				</Badge>
			)}
		</span>
	) : null;

	if (slides.length < 2) {
		return (
			<>
				{slides.map(imageOf)}
				{badge}
			</>
		);
	}

	return (
		<>
			<div
				ref={stripRef}
				role="group"
				aria-label={event.photosTitle}
				// In the tab order, so the arrow keys scroll it
				tabIndex={0}
				// For the pointer: the left half goes back, the right half on. The keyboard has the two buttons.
				onClick={({ currentTarget, clientX }) => {
					const { left, width } = currentTarget.getBoundingClientRect();
					step(clientX < left + width / 2 ? -1 : 1);
				}}
				onScroll={({ currentTarget }) => {
					setIndex(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth));
					setMoved(true);
				}}
				className={cn(
					'absolute inset-0 flex cursor-pointer snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain scroll-smooth focus-visible:ring-offset-0 focus-visible:ring-inset motion-reduce:scroll-auto',
					focusRingClassName,
				)}
			>
				{slides.map((slide) => (
					<div key={slide.id} className="relative h-full w-full shrink-0 snap-center">
						{imageOf(slide)}
					</div>
				))}
			</div>
			<button
				type="button"
				aria-label={labels.previousPhoto}
				aria-disabled={index === 0}
				onClick={() => step(-1)}
				className={cn(photoStepClassName, 'left-3')}
			>
				<ChevronLeft aria-hidden />
			</button>
			<button
				type="button"
				aria-label={labels.nextPhoto}
				aria-disabled={index === slides.length - 1}
				onClick={() => step(1)}
				className={cn(photoStepClassName, 'right-3')}
			>
				<ChevronRight aria-hidden />
			</button>
			{badge}
		</>
	);
};

/** A dark panel across the full width: the day in large, the texts with the actions, the photo on the right. */
const WideCard = ({ event, labels, onOpen, onOpenPhotos, triggerRef }: FormatProps) => {
	// The photos badge sits in the corner of the photo
	const foot = footOf(event, 'lg', event.tags);

	return (
		<div className="@container">
			<article
				className={cn(
					'bg-foreground text-primary-foreground shadow-card grid rounded-4xl p-4 scheme-dark @3xl:grid-cols-[208px_minmax(0,1fr)_minmax(0,1.02fr)] @3xl:gap-4',
					midWidth.card,
				)}
			>
				<p className={cn('flex flex-col gap-3.5 px-3 pt-7 @3xl:py-6 @3xl:pr-0 @3xl:pl-6', midWidth.date)}>
					{/* The line height only shows between the two lines of a range such as "5–10": the margins take it back off the outside. */}
					<span className="-my-[0.06em] -ml-0.5 pt-0.5 text-8xl leading-[0.86] tracking-[-0.055em] @3xl:text-9xl">
						{event.day}
					</span>
					<span className={cn('mt-2.5 text-xl leading-snug', midWidth.month)}>{event.monthLong}</span>
				</p>
				<div
					className={cn(
						'flex min-w-0 flex-col justify-between gap-8 px-3 pt-5 pb-3 @3xl:px-4 @3xl:pt-6 @3xl:pb-5',
						midWidth.unwrap,
					)}
				>
					<div className={cn('flex flex-col gap-3', midWidth.texts)}>
						<h3 className="text-3xl leading-[1.08] font-medium tracking-tight text-balance @3xl:-mt-1 @5xl:text-4xl">
							{event.title}
						</h3>
						{event.place || event.time ? (
							<p className="text-lg leading-normal">
								{event.place ? <span className="block">{event.place}</span> : null}
								{event.time ? <span className="block">{event.time}</span> : null}
							</p>
						) : null}
						{event.entry ? <p className="text-banner-blue text-base leading-normal">{event.entry}</p> : null}
					</div>
					<div className={cn('flex flex-col gap-5.5', midWidth.unwrap)}>
						{foot.isEmpty ? null : (
							// A div: the badges are no phrasing content
							<div className={cn('flex min-h-9 items-center gap-3 text-sm leading-snug', midWidth.foot)}>
								{foot.faces}
								{foot.tags}
								{foot.note}
							</div>
						)}
						<div className={cn('flex flex-wrap gap-2.5', midWidth.actions)}>
							{event.upcoming && event.signUpHref ? (
								<Button asChild variant="outline">
									<NextLink href={event.signUpHref}>{labels.signUp}</NextLink>
								</Button>
							) : null}
							<Button ref={triggerRef} type="button" variant="outline-inverse" data-event={event.slug} onClick={onOpen}>
								{labels.details}
							</Button>
						</div>
					</div>
				</div>
				<div
					className={cn(
						'relative order-first h-60 overflow-hidden rounded-2xl @3xl:order-none @3xl:h-auto @3xl:min-h-90',
						midWidth.photo,
						!event.image && eventFallbackClassName,
						// As dark as the card, an empty photo would only be a gap above the date. In three columns it stays
						// and keeps the height of the card
						!event.image && event.photos.length === 0 && 'hidden @3xl:block',
					)}
				>
					<WidePhotos event={event} labels={labels} onOpenPhotos={onOpenPhotos} />
				</div>
			</article>
		</div>
	);
};

// The whole card opens the details. Its label says so, as the content alone reads as a list of facts
const cardButtonProps = ({ event, onOpen, triggerRef }: Pick<FormatProps, 'event' | 'onOpen' | 'triggerRef'>) => ({
	ref: triggerRef,
	type: 'button' as const,
	'aria-label': event.openLabel,
	'data-event': event.slug,
	onClick: onOpen,
});

const cardButtonClassName = `group/event cursor-pointer text-left ${focusRingClassName}`;

/** The photo in 4:5 with the date on a white tile. Title and place sit at the same height across a row of posters. */
const PosterCard = ({ event, onOpen, triggerRef }: FormatProps) => {
	// The photos badge sits in the corner of the photo
	const foot = footOf(event, 'default', event.tags);

	return (
		<button
			{...cardButtonProps({ event, onOpen, triggerRef })}
			className={cn(
				cardButtonClassName,
				'shadow-card relative block aspect-4/5 w-full overflow-hidden rounded-3xl text-white',
				eventFallbackClassName,
			)}
		>
			{event.image ? (
				<>
					<Image
						src={event.image.portraitSrc ?? event.image.src}
						alt=""
						fill
						sizes="(min-width: 64rem) 360px, (min-width: 40rem) 50vw, 100vw"
						className="object-cover transition-transform duration-700 ease-out group-hover/event:scale-104 motion-reduce:transition-none"
					/>
					<span className="absolute inset-0 bg-[linear-gradient(180deg,hsl(var(--foreground)/0.16)_0%,hsl(var(--foreground)/0)_26%,hsl(var(--foreground)/0)_40%,hsl(var(--foreground)/0.72)_72%,hsl(var(--foreground)/0.94)_100%)]" />
				</>
			) : null}
			<span className="bg-card text-foreground shadow-photo-badge absolute top-4.5 left-4.5 flex h-17 min-w-19 flex-col items-center justify-center rounded-2xl px-3">
				<span className="text-2xl leading-none font-medium whitespace-nowrap">{event.day}</span>
				<span className="mt-1.5 text-xs leading-none font-medium whitespace-nowrap">{event.month}</span>
			</span>
			{event.photosTitle ? (
				<span className="absolute top-4.5 right-4.5 flex">
					<Badge variant="frosted" size="lg">
						{event.photosTitle}
					</Badge>
				</span>
			) : null}
			<span className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-5.5">
				{event.upcoming && event.entry ? (
					<span className="mb-1.5 self-start">
						<Badge variant="positive" size="xl">
							{event.entry}
						</Badge>
					</span>
				) : null}
				<span className="text-2xl leading-[1.12] font-medium tracking-[-0.01em] text-balance">{event.title}</span>
				{/* Always one line high, also without a place, so the titles of a row stay level */}
				<span className="min-h-5 truncate text-sm leading-5">{event.shortPlace ?? event.place}</span>
				{foot.isEmpty ? null : (
					<span className="mt-2 flex h-9 items-center gap-2.5 text-sm leading-tight">
						{foot.faces}
						{foot.tags}
						{foot.note}
					</span>
				)}
			</span>
		</button>
	);
};

/** A compact card for running text and lists: a thumbnail, a label, the title, date and city. */
const SmallCard = ({ event, onOpen, triggerRef }: FormatProps) => (
	<button
		{...cardButtonProps({ event, onOpen, triggerRef })}
		className={cn(
			cardButtonClassName,
			'bg-card text-foreground shadow-card hover:shadow-raised grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 rounded-3xl py-3 pr-4 pl-3 transition-shadow motion-reduce:transition-none',
		)}
	>
		<span className={cn('relative block size-22 overflow-hidden rounded-2xl', eventFallbackClassName)}>
			{event.image ? (
				<Image src={event.image.squareSrc ?? event.image.src} alt="" fill sizes="88px" className="object-cover" />
			) : null}
		</span>
		<span className="flex min-w-0 flex-col gap-1">
			<span className="flex items-center gap-1.5 text-sm leading-tight font-medium text-[hsl(var(--gradient-button-from))]">
				<Calendar aria-hidden className="size-4 shrink-0" />
				{event.kind}
			</span>
			<span className="text-lg leading-tight font-medium text-pretty">{event.title}</span>
			<span className="text-muted-foreground text-sm leading-snug text-pretty">{event.summary}</span>
		</span>
	</button>
);

/** One line of the list view: date, thumbnail, title and place, the note with the faces. */
const RowCard = ({ event, onOpen, triggerRef }: FormatProps) => {
	const foot = footOf(event, 'default', withPhotosTag(event));

	return (
		<div className="@container">
			<button
				{...cardButtonProps({ event, onOpen, triggerRef })}
				// The ring sits inside: the list clips what leaves its rounded corners
				className={cn(
					cardButtonClassName,
					'text-foreground hover:bg-muted/50 grid w-full grid-cols-[78px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-5 transition-colors focus-visible:ring-offset-0 focus-visible:ring-inset motion-reduce:transition-none @3xl:grid-cols-[132px_104px_minmax(0,1fr)_auto] @3xl:gap-7 @3xl:px-7',
				)}
			>
				<span className="flex flex-col gap-1.5">
					<span className="-ml-0.5 text-3xl leading-none tracking-[-0.045em] whitespace-nowrap @3xl:text-5xl">
						{event.day}
					</span>
					<span className="text-muted-foreground text-sm leading-none">{event.month}</span>
				</span>
				<span className={cn('relative hidden h-19.5 w-26 overflow-hidden rounded-2xl @3xl:block', eventFallbackClassName)}>
					{event.image ? (
						<Image src={event.image.squareSrc ?? event.image.src} alt="" fill sizes="104px" className="object-cover" />
					) : null}
				</span>
				<span className="flex min-w-0 flex-col gap-1">
					<span className="text-xl leading-tight font-medium text-balance">{event.title}</span>
					{event.place ? <span className="text-muted-foreground text-sm leading-snug">{event.place}</span> : null}
				</span>
				{foot.isEmpty ? null : (
					<span className="text-muted-foreground col-start-2 flex items-center gap-3 text-sm leading-snug @3xl:col-start-auto @3xl:justify-end">
						{foot.note}
						{foot.tags}
						{foot.faces}
					</span>
				)}
			</button>
		</div>
	);
};

const formats = {
	wide: WideCard,
	poster: PosterCard,
	small: SmallCard,
	row: RowCard,
};

type Props = {
	event: EventCardEvent;
	/** `row` is the line of a list view; give the rows a shared surface, as `EventList` does. */
	format?: keyof typeof formats;
	labels: EventCardLabels;
	/** Starts with the details open, e.g. to show them in a story. */
	defaultOpen?: boolean;
};

/**
 * An event as a card. A click opens its details in a dialog, a bottom drawer on phones: the text with the actions,
 * the people and the photos.
 */
// Renders nothing. A link on the page or the back button can change the query without loading the page anew: the
// router then renders this again, and the card looks at the address. In a boundary of its own, so that reading
// the query does not keep the card out of the cached page.
const AddressWatcher = ({ onChange }: { onChange: () => void }) => {
	const searchParams = useSearchParams();

	useEffect(() => {
		onChange();
	}, [searchParams, onChange]);

	return null;
};

export const EventCard = ({ event, format = 'small', labels, defaultOpen = false }: Props) => {
	const [open, setOpen] = useState(defaultOpen);
	const [atPhotos, setAtPhotos] = useState(false);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const inAddressRef = useRef(false);
	// What had the focus when a link opened the details, e.g. that link
	const openerRef = useRef<HTMLElement | null>(null);
	const Format = formats[format];
	const { slug } = event;

	// A page is cached without its query, so only the browser knows that the address names this event
	const followAddress = () => {
		if (!slug) {
			return;
		}
		const inAddress = isEventInAddress(slug);
		if (inAddress === inAddressRef.current) {
			return;
		}
		inAddressRef.current = inAddress;
		if (!inAddress) {
			setOpen(false);

			return;
		}
		// A click on this card put the event into the address
		if (open) {
			return;
		}
		// A page can show an event twice: only its first card opens, and not when a click on the other one already did
		const escapedSlug = CSS.escape(slug);
		if (
			document.querySelector(`[data-event="${escapedSlug}"]`) === triggerRef.current &&
			// Closed details stay in the page while they fade out
			!document.querySelector(`[data-event-details="${escapedSlug}"][data-state="open"]`)
		) {
			const { activeElement } = document;
			openerRef.current = activeElement instanceof HTMLElement && activeElement !== document.body ? activeElement : null;
			setOpen(true);
		}
	};

	const changeOpen = (next: boolean, photos = false) => {
		setOpen(next);
		setAtPhotos(photos);
		if (next) {
			openerRef.current = null;
		}
		if (slug) {
			window.history.replaceState(null, '', eventAddress(next ? slug : undefined));
		}
	};

	return (
		<>
			<Suspense fallback={null}>
				<AddressWatcher onChange={followAddress} />
			</Suspense>
			<Format
				event={event}
				labels={labels}
				onOpen={() => changeOpen(true)}
				onOpenPhotos={() => changeOpen(true, true)}
				triggerRef={triggerRef}
			/>
			<Dialog open={open} onOpenChange={(next) => changeOpen(next)}>
				<DialogContent
					data-event-details={slug}
					size="lg"
					surface="borderless"
					padding="none"
					closeLabel={labels.close}
					aria-describedby={undefined}
					onOpenAutoFocus={(openEvent) => {
						// The first control can be a badge with a hint, which would show at once: focus the dialog itself
						if (openEvent.currentTarget instanceof HTMLElement) {
							openEvent.preventDefault();
							openEvent.currentTarget.focus();
						}
					}}
					onCloseAutoFocus={(closeEvent) => {
						// Without a trigger of its own the dialog has nothing to return the focus to, and Safari does not focus
						// a button on click: back to the link that opened the details, else to the card
						closeEvent.preventDefault();
						(openerRef.current?.isConnected ? openerRef.current : triggerRef.current)?.focus();
					}}
				>
					<EventDetails event={event} labels={labels} startAtPhotos={atPhotos} />
				</DialogContent>
			</Dialog>
		</>
	);
};
