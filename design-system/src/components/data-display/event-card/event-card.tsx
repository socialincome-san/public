'use client';

import { ArrowUpRight, Calendar } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { Button } from '../../actions/button/button';
import { Dialog, DialogContent } from '../../overlays/dialog/dialog';
import { AvatarStack } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import {
	type EventCardEvent,
	type EventCardLabels,
	eventAddress,
	EventDetails,
	eventFallbackClassName,
	isEventInAddress,
} from './event-details';

export type { EventCardEvent, EventCardLabels };

const MAX_FACES = 3;

const focusRingClassName =
	'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden';

const arrowClassName =
	'grid shrink-0 place-items-center rounded-full transition-colors group-hover/event:bg-foreground group-hover/event:text-primary-foreground motion-reduce:transition-none [&_svg]:size-4.5';

type FormatProps = {
	event: EventCardEvent;
	labels: EventCardLabels;
	onOpen: () => void;
	triggerRef: RefObject<HTMLButtonElement | null>;
};

const facesOf = (event: EventCardEvent) =>
	event.people
		.filter((person) => person.imageSrc)
		.slice(0, MAX_FACES)
		.map((person) => ({
			name: [person.firstName, person.lastName].filter(Boolean).join(' '),
			imageSrc: person.imageSrc,
		}));

// The faces and the note in one line, or nothing: an event without either leaves no gap
const footOf = (event: EventCardEvent, ring: 'card' | 'foreground', size: 'default' | 'lg') => {
	const faces = facesOf(event);

	return {
		faces: faces.length > 0 ? <AvatarStack people={faces} size={size} ring={ring} /> : null,
		note: event.note ? <span>{event.note}</span> : null,
		isEmpty: faces.length === 0 && !event.note,
	};
};

/** A dark panel across the full width: the day in large, the texts with the actions, the photo on the right. */
const WideCard = ({ event, labels, onOpen, triggerRef }: FormatProps) => {
	const foot = footOf(event, 'foreground', 'lg');

	return (
		<div className="@container">
			<article className="bg-foreground text-primary-foreground shadow-card grid rounded-4xl p-4 scheme-dark @3xl:grid-cols-[208px_minmax(0,1fr)_minmax(0,1.02fr)] @3xl:gap-4">
				<p className="flex flex-col gap-3.5 px-3 pt-7 @3xl:py-6 @3xl:pr-0 @3xl:pl-6">
					<span className="-ml-0.5 pt-0.5 text-8xl leading-[0.74] tracking-[-0.055em] @3xl:text-9xl">{event.day}</span>
					<span className="mt-2.5 text-xl leading-snug">{event.monthLong}</span>
				</p>
				<div className="flex min-w-0 flex-col justify-between gap-8 px-3 pt-5 pb-3 @3xl:px-4 @3xl:pt-6 @3xl:pb-5">
					<div className="flex flex-col gap-3">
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
					<div className="flex flex-col gap-5.5">
						{foot.isEmpty ? null : (
							<p className="flex min-h-9 items-center gap-3 text-sm leading-snug">
								{foot.faces}
								{foot.note}
							</p>
						)}
						<div className="flex flex-wrap gap-2.5">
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
						!event.image && eventFallbackClassName(event.id),
					)}
				>
					{event.image ? (
						<Image
							src={event.image.src}
							alt={event.image.alt}
							fill
							sizes="(min-width: 64rem) 520px, 100vw"
							className="object-cover"
						/>
					) : null}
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
	const foot = footOf(event, 'card', 'default');

	return (
		<button
			{...cardButtonProps({ event, onOpen, triggerRef })}
			className={cn(
				cardButtonClassName,
				'shadow-card relative block aspect-4/5 w-full overflow-hidden rounded-3xl text-white',
				eventFallbackClassName(event.id),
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
				<span className="mt-1.5 text-xs leading-none whitespace-nowrap">{event.month}</span>
			</span>
			<span
				aria-hidden="true"
				className={cn(arrowClassName, 'bg-card text-foreground shadow-photo-badge absolute top-4.5 right-4.5 size-11')}
			>
				<ArrowUpRight />
			</span>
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
				<span className="mt-2 flex h-9 items-center gap-2.5 text-sm leading-tight">
					{foot.faces}
					{foot.note}
				</span>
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
			'bg-card text-foreground shadow-card hover:shadow-raised grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-3xl py-3 pr-4 pl-3 transition-shadow motion-reduce:transition-none',
		)}
	>
		<span className={cn('relative block size-22 overflow-hidden rounded-2xl', eventFallbackClassName(event.id))}>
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
		<span aria-hidden="true" className={cn(arrowClassName, 'bg-muted size-10')}>
			<ArrowUpRight />
		</span>
	</button>
);

/** One line of the list view: date, thumbnail, title and place, the note with the faces. */
const RowCard = ({ event, onOpen, triggerRef }: FormatProps) => {
	const foot = footOf(event, 'card', 'default');

	return (
		<div className="@container">
			<button
				{...cardButtonProps({ event, onOpen, triggerRef })}
				// The ring sits inside: the list clips what leaves its rounded corners
				className={cn(
					cardButtonClassName,
					'text-foreground hover:bg-muted/50 grid w-full grid-cols-[78px_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-5 transition-colors focus-visible:ring-offset-0 focus-visible:ring-inset motion-reduce:transition-none @3xl:grid-cols-[132px_104px_minmax(0,1fr)_auto_44px] @3xl:gap-7 @3xl:px-7',
				)}
			>
				<span className="flex flex-col gap-1.5">
					<span className="-ml-0.5 text-3xl leading-none tracking-[-0.045em] whitespace-nowrap @3xl:text-5xl">
						{event.day}
					</span>
					<span className="text-muted-foreground text-sm leading-none">{event.month}</span>
				</span>
				<span
					className={cn(
						'relative hidden h-19.5 w-26 overflow-hidden rounded-2xl @3xl:block',
						eventFallbackClassName(event.id),
					)}
				>
					{event.image ? (
						<Image src={event.image.squareSrc ?? event.image.src} alt="" fill sizes="104px" className="object-cover" />
					) : null}
				</span>
				<span className="flex min-w-0 flex-col gap-1">
					<span className="text-xl leading-tight font-medium text-balance">{event.title}</span>
					{event.place ? <span className="text-muted-foreground text-sm leading-snug">{event.place}</span> : null}
				</span>
				{foot.isEmpty ? (
					<span className="hidden @3xl:block" />
				) : (
					<span className="text-muted-foreground col-start-2 flex items-center gap-3 text-sm leading-snug @3xl:col-start-auto @3xl:justify-end">
						{foot.note}
						{foot.faces}
					</span>
				)}
				<span aria-hidden="true" className={cn(arrowClassName, 'bg-muted hidden size-11 @3xl:grid')}>
					<ArrowUpRight />
				</span>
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
export const EventCard = ({ event, format = 'small', labels, defaultOpen = false }: Props) => {
	const [open, setOpen] = useState(defaultOpen);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const Format = formats[format];
	const { slug } = event;

	// A page is cached without its query, so only the browser knows that a shared link names this event
	useEffect(() => {
		// A page can show an event twice; only its first card opens
		if (
			slug &&
			isEventInAddress(slug) &&
			document.querySelector(`[data-event="${CSS.escape(slug)}"]`) === triggerRef.current
		) {
			setOpen(true);
		}
	}, [slug]);

	const changeOpen = (next: boolean) => {
		setOpen(next);
		if (slug) {
			window.history.replaceState(null, '', eventAddress(next ? slug : undefined));
		}
	};

	return (
		<>
			<Format event={event} labels={labels} onOpen={() => changeOpen(true)} triggerRef={triggerRef} />
			<Dialog open={open} onOpenChange={changeOpen}>
				<DialogContent
					size="lg"
					padding="none"
					closeLabel={labels.close}
					aria-describedby={undefined}
					onCloseAutoFocus={(closeEvent) => {
						// Safari does not focus a button on click, so there is nothing for the dialog to return to
						closeEvent.preventDefault();
						triggerRef.current?.focus();
					}}
				>
					<EventDetails event={event} labels={labels} />
				</DialogContent>
			</Dialog>
		</>
	);
};
