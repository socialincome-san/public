'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Calendar, Check, Download, FileText, Link as LinkIcon, Plus } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { useCopyToClipboard } from '../../../use-copy-to-clipboard';
import { Button } from '../../actions/button/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { AvatarStack } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import { PersonPill } from '../person-pill/person-pill';
import { type GalleryPhoto, PhotoGalleryDetail } from '../photo-gallery/photo-gallery-detail';
import { EVENT_PARAM } from './event-address';

export type EventPerson = {
	firstName: string;
	lastName?: string;
	imageSrc?: string;
	/** A profile to link to. People without one, e.g. guests, show as plain pills. */
	href?: string;
	/** Comes first among the faces on the cards, with a crown before the name. */
	winner?: boolean;
};

/** A small badge next to the faces on the cards and above the title of the details. The hint shows on hover. */
export type EventTag = {
	label: string;
	hint?: string;
};

/** One row beside the description, e.g. "When" with the date and the time below it. */
export type EventFact = {
	label: string;
	lines: string[];
	/** Shown with their portraits above the lines, e.g. the winners of a quiz. */
	people?: EventPerson[];
};

export type EventCardEvent = {
	id: string;
	/**
	 * Names the event in the address of the page: `?event=writathon` opens its details, and the details offer that
	 * address to copy. Without it the details have no address of their own.
	 */
	slug?: string;
	title: string;
	/** Upcoming events offer the sign-up and the calendar file; past ones show who was there. */
	upcoming: boolean;
	/** `portraitSrc` (4:5) is for the poster, `squareSrc` for the small card and the list row. Both fall back to `src`. */
	image?: {
		src: string;
		alt: string;
		portraitSrc?: string;
		squareSrc?: string;
		/** The one of `photos` that the image shows, so the wide card does not show it twice. */
		photoId?: string;
	};
	/** The large number of the date: "12", or "5–10" for several days. */
	day: string;
	/** Below the day on the date tile and in the list row, e.g. "Dec 2026". */
	month: string;
	/** Below the large day of the wide card, e.g. "June 2027". */
	monthLong: string;
	/** For the wide card and the list row, e.g. "Mythenquai, Zurich". */
	place?: string;
	/** For the poster, which has one line for it. Falls back to `place`. */
	shortPlace?: string;
	/** The line below the title of the small card, e.g. "9–10 May 2026, Bern". */
	summary: string;
	/** For the wide card, e.g. "Saturday, 4 pm to midnight". */
	time?: string;
	/** For the wide card and the pill of the poster, e.g. "Open to everyone, free". */
	entry?: string;
	/** A badge above the title of the details, e.g. "Hybrid". Not on the cards. */
	attendance?: string;
	/** E.g. "Hangout" with what that means as its hint. The photos get their badge from `photosTitle`. */
	tags: EventTag[];
	/** A short text after the badges, e.g. "5 planning to come". */
	note?: string;
	/** The label of the small card, e.g. "Event" or "Upcoming event". */
	kind: string;
	/** Accessible name of the card, e.g. "Event: Writathon, 9–10 May 2026, show details". */
	openLabel: string;
	/** Without it no sign-up button shows anywhere. */
	signUpHref?: string;
	/** A sentence, or formatted text: paragraphs, lists and links. */
	description?: ReactNode;
	facts: EventFact[];
	calendarHref?: string;
	agendaHref?: string;
	articleHref?: string;
	/** The first three with a portrait also show as faces on the cards. */
	people: EventPerson[];
	/** Heading above the people, e.g. "11 people took part". Without it the details list no people. */
	peopleTitle?: string;
	showAllPeopleLabel: string;
	showFewerPeopleLabel: string;
	/** Square thumbnails in `src`, the whole photo in `detailSrc`. */
	photos: GalleryPhoto[];
	/** Heads the photos in the details and is a badge on the cards, e.g. "24 photos". */
	photosTitle?: string;
	showAllPhotosLabel: string;
	showFewerPhotosLabel: string;
};

export type EventCardLabels = {
	signUp: string;
	details: string;
	addToCalendar: string;
	agenda: string;
	journalArticle: string;
	copyLink: string;
	linkCopied: string;
	/** The dashed pill after the people planning to come, linked to the sign-up. */
	andYou: string;
	close: string;
	previousPhoto: string;
	nextPhoto: string;
};

/** The address of the current page, with or without the event whose details it opens. */
export const eventAddress = (slug?: string) => {
	const url = new URL(window.location.href);
	if (slug) {
		url.searchParams.set(EVENT_PARAM, slug);
	} else {
		url.searchParams.delete(EVENT_PARAM);
	}

	return url;
};

export const isEventInAddress = (slug: string) => new URLSearchParams(window.location.search).get(EVENT_PARAM) === slug;

const INITIAL_PEOPLE = 9;
const INITIAL_PHOTOS = 10;

/** The surface of an event without a photo. */
export const eventFallbackClassName = 'bg-foreground';

const sectionHeadingClassName = 'text-xl leading-snug font-medium';

const FactPerson = ({ person }: { person: EventPerson }) => {
	const name = [person.firstName, person.lastName].filter(Boolean).join(' ');

	return (
		<span className="mt-1 flex items-center gap-2">
			<AvatarStack people={[{ name, imageSrc: person.imageSrc }]} size="sm" />
			{person.href ? (
				<NextLink
					href={person.href}
					className="focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
				>
					{name}
				</NextLink>
			) : (
				name
			)}
		</span>
	);
};

type Props = {
	event: EventCardEvent;
	labels: EventCardLabels;
	/** Opens scrolled to the photos, with all of them shown. */
	startAtPhotos?: boolean;
};

/** The content of the details dialog of an `EventCard`. */
export const EventDetails = ({ event, labels, startAtPhotos = false }: Props) => {
	const [showsAllPeople, setShowsAllPeople] = useState(false);
	const [showsAllPhotos, setShowsAllPhotos] = useState(startAtPhotos);
	const photosRef = useRef<HTMLElement>(null);

	useEffect(() => {
		if (startAtPhotos) {
			photosRef.current?.scrollIntoView();
		}
	}, [startAtPhotos]);
	// Kept after closing, so the viewer leaves the way it came
	const [viewer, setViewer] = useState({ open: false, index: 0, sheet: false });
	const photoButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);
	const { copied, copy } = useCopyToClipboard(2000);

	const signUpHref = event.upcoming ? event.signUpHref : undefined;
	const calendarHref = event.upcoming ? event.calendarHref : undefined;
	const { slug } = event;
	const hasActions = Boolean(signUpHref ?? calendarHref ?? event.agendaHref ?? event.articleHref);
	const hasLead = Boolean(event.description) || hasActions;
	const copyLinkButton = slug ? (
		<Button type="button" variant="secondary" onClick={() => copy(eventAddress(slug).href)}>
			{copied ? <Check aria-hidden /> : <LinkIcon aria-hidden />}
			<span aria-live="polite">{copied ? labels.linkCopied : labels.copyLink}</span>
		</Button>
	) : null;
	const people = event.peopleTitle ? event.people : [];
	const visiblePeople = showsAllPeople ? people : people.slice(0, INITIAL_PEOPLE);
	const visiblePhotos = showsAllPhotos ? event.photos : event.photos.slice(0, INITIAL_PHOTOS);

	return (
		<div className="@container min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain">
			<div className={cn('relative', event.image ? 'h-60 sm:h-90' : cn('h-60 sm:h-65', eventFallbackClassName))}>
				{event.image ? (
					<>
						<Image
							src={event.image.src}
							alt={event.image.alt}
							fill
							sizes="(min-width: 40rem) 896px, 100vw"
							className="object-cover"
						/>
						<span className="from-foreground/0 to-foreground/90 absolute inset-0 bg-linear-to-b from-36%" />
					</>
				) : null}
				<div className="absolute inset-x-6 bottom-5.5 flex flex-col items-start gap-3 sm:inset-x-10 sm:bottom-8">
					{event.attendance || event.tags.length > 0 ? (
						<div className="flex flex-wrap gap-2">
							{event.attendance ? (
								<Badge variant="ghost" size="lg">
									{event.attendance}
								</Badge>
							) : null}
							{event.tags.map(({ label, hint }) =>
								hint ? (
									<Tooltip key={label}>
										{/* A button, so a tap and the keyboard reach the hint too */}
										<TooltipTrigger asChild>
											<button
												type="button"
												className="flex cursor-help rounded-full focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
											>
												<Badge variant="ghost" size="lg">
													{label}
												</Badge>
											</button>
										</TooltipTrigger>
										<TooltipContent>{hint}</TooltipContent>
									</Tooltip>
								) : (
									<Badge key={label} variant="ghost" size="lg">
										{label}
									</Badge>
								),
							)}
						</div>
					) : null}
					<DialogPrimitive.Title className="text-4xl leading-[1.05] font-medium tracking-tight text-balance text-white focus:outline-none sm:text-5xl">
						{event.title}
					</DialogPrimitive.Title>
				</div>
			</div>
			<div className="text-foreground flex flex-col gap-9 px-6 pt-7 pb-8 sm:gap-11 sm:p-10">
				<div className={cn('grid gap-8', hasLead && '@3xl:grid-cols-[minmax(0,1fr)_270px] @3xl:gap-x-14')}>
					{hasLead ? (
						<div className="flex flex-col justify-between gap-7">
							{event.description ? (
								<div className="text-xl leading-normal text-pretty [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
									{event.description}
								</div>
							) : null}
							{hasActions || copyLinkButton ? (
								<div className="flex flex-wrap gap-2">
									{signUpHref ? (
										<Button asChild variant="foreground">
											<NextLink href={signUpHref}>{labels.signUp}</NextLink>
										</Button>
									) : null}
									{calendarHref ? (
										<Button asChild variant="secondary">
											{/* A file to download, not a page to go to */}
											<a href={calendarHref} download>
												<Calendar aria-hidden />
												{labels.addToCalendar}
											</a>
										</Button>
									) : null}
									{event.agendaHref ? (
										<Button asChild variant="secondary">
											<a href={event.agendaHref}>
												<Download aria-hidden />
												{labels.agenda}
											</a>
										</Button>
									) : null}
									{event.articleHref ? (
										<Button asChild variant="secondary">
											<NextLink href={event.articleHref}>
												<FileText aria-hidden />
												{labels.journalArticle}
											</NextLink>
										</Button>
									) : null}
									{copyLinkButton}
								</div>
							) : null}
						</div>
					) : null}
					{/* Without a text or actions beside them, the facts sit next to each other */}
					<dl className={cn('flex flex-col gap-4.5', !hasLead && '@3xl:flex-row @3xl:gap-14')}>
						{event.facts.map((fact) => (
							<div key={fact.label}>
								<dt className="text-muted-foreground text-sm">{fact.label}</dt>
								<dd className="mt-0.5 text-base leading-snug">
									{fact.people?.map((person, index) => (
										// Two people can share a name; the position keeps their keys apart
										<FactPerson key={[index, person.firstName, person.lastName].join(' ')} person={person} />
									))}
									{fact.lines.map((line) => (
										<span key={line} className="block">
											{line}
										</span>
									))}
								</dd>
							</div>
						))}
					</dl>
					{/* Alone beside the facts the button would hold a whole column */}
					{!hasLead && copyLinkButton ? <div>{copyLinkButton}</div> : null}
				</div>
				{people.length > 0 ? (
					<section className="flex flex-col gap-4">
						<h3 className={sectionHeadingClassName}>{event.peopleTitle}</h3>
						<ul className="flex flex-wrap gap-2 @md:grid @md:grid-cols-2 @3xl:grid-cols-3">
							{visiblePeople.map((person, index) => (
								// Two guests can share a name; the list only grows and shrinks at its end
								<li key={[index, person.firstName, person.lastName].join(' ')} className="max-w-full min-w-0">
									<PersonPill
										firstName={person.firstName}
										lastName={person.lastName}
										image={person.imageSrc ? { src: person.imageSrc, alt: '' } : null}
										href={person.href}
										surface="muted"
										fullWidth
									/>
								</li>
							))}
							{signUpHref ? (
								<li className="max-w-full min-w-0">
									<NextLink
										href={signUpHref}
										className="bg-card hover:bg-muted focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 rounded-full border-[1.5px] border-dashed border-[hsl(var(--gradient-card-from))] p-1 pr-5 text-base transition-colors focus-visible:ring-1 focus-visible:outline-hidden"
									>
										<span aria-hidden="true" className="bg-muted grid size-11 shrink-0 place-items-center rounded-full">
											<Plus className="size-4.5" />
										</span>
										{labels.andYou}
									</NextLink>
								</li>
							) : null}
						</ul>
						{people.length > INITIAL_PEOPLE ? (
							<div>
								<Button
									type="button"
									variant="outline"
									aria-expanded={showsAllPeople}
									onClick={() => setShowsAllPeople((shown) => !shown)}
								>
									{showsAllPeople ? event.showFewerPeopleLabel : event.showAllPeopleLabel}
								</Button>
							</div>
						) : null}
					</section>
				) : null}
				{event.photos.length > 0 ? (
					<section ref={photosRef} className="flex scroll-mt-8 flex-col gap-4">
						{event.photosTitle ? <h3 className={sectionHeadingClassName}>{event.photosTitle}</h3> : null}
						<ul className="grid grid-cols-2 gap-2 @xl:grid-cols-5">
							{visiblePhotos.map((photo, index) => (
								<li key={photo.id}>
									<button
										ref={(element) => {
											photoButtonsRef.current[index] = element;
										}}
										type="button"
										aria-label={photo.openLabel}
										onClick={() => setViewer({ open: true, index, sheet: window.matchMedia('(width < 40rem)').matches })}
										className="bg-banner-blue focus-visible:ring-ring relative block aspect-square w-full cursor-pointer overflow-hidden rounded-2xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden"
									>
										<Image
											src={photo.src}
											alt=""
											fill
											sizes="(min-width: 40rem) 160px, 50vw"
											className="object-cover transition-opacity hover:opacity-85"
										/>
									</button>
								</li>
							))}
						</ul>
						{event.photos.length > INITIAL_PHOTOS ? (
							<div>
								<Button
									type="button"
									variant="outline"
									aria-expanded={showsAllPhotos}
									onClick={() => setShowsAllPhotos((shown) => !shown)}
								>
									{showsAllPhotos ? event.showFewerPhotosLabel : event.showAllPhotosLabel}
								</Button>
							</div>
						) : null}
					</section>
				) : null}
			</div>
			<PhotoGalleryDetail
				title={event.title}
				hideTitle={false}
				photos={event.photos}
				open={viewer.open}
				initialIndex={viewer.index}
				sheet={viewer.sheet}
				labels={{ close: labels.close, previous: labels.previousPhoto, next: labels.nextPhoto }}
				onClose={() => setViewer((current) => ({ ...current, open: false }))}
				onCloseAutoFocus={(closeEvent) => {
					// A dialog returns the focus to its trigger, and the viewer has none
					closeEvent.preventDefault();
					photoButtonsRef.current[viewer.index]?.focus();
				}}
			/>
		</div>
	);
};
