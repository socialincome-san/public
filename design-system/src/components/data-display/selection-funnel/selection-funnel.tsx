'use client';

import { cva } from 'class-variance-authority';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import {
	useEffect,
	useRef,
	useState,
	type CSSProperties,
	type FocusEvent,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
} from 'react';
import { cn } from '../../../cn';
import { usePrefersReducedMotion } from '../../../use-media-query';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { CountryFlag } from '../country-flag/country-flag';
import { getBarWidths } from './selection-funnel-layout';
import { DRAW_STEP, STEP_COUNT, STEP_DURATIONS_MS } from './selection-funnel-steps';
import { useSelectionFunnelMap } from './use-selection-funnel-map';

export type SelectionFunnelStep = {
	// One more filter on the step before: "on Earth", "living in extreme poverty", "in Sub-Saharan Africa". The
	// card puts `stepPrefix` in front of each, so they read "Everyone on Earth", "Everyone in Sub-Saharan Africa".
	label: string;
	number: string;
	// A short form such as "8.3B". In the row of columns all numbers give way to their short forms as soon as one of
	// them would take two lines.
	shortNumber?: string;
	// The number as a number, for the bar behind the step in the stacked list; bars show only if every step has one
	value?: number;
	// Carries on from the number below the map, e.g. "of them live in extreme poverty, on less than $3 a day."
	// Links in it look like the text around them, underlined; `<strong>` marks the sentence that leads on to the
	// next step.
	text?: ReactNode;
	// What to do next, to the right of the text, e.g. a donate button on the last step
	action?: ReactNode;
	// Where the number comes from, small below the text, e.g. "World Bank"
	source?: string;
	// What exactly the source counted and for which year; a tooltip on the source
	sourceNote?: string;
	// Round flags after the label, each with its country's name in a tooltip; `label` names them all for screen readers
	flags?: { countries: { code: string; name: string }[]; label: string };
	// Read out for the next button, e.g. "Next: in Sub-Saharan Africa"; falls back to `labels.next`
	nextLabel?: string;
};

type SelectionFunnelProps = {
	// A line across the top of the card that names what the steps show; a Badge may sit in it
	cardTitle?: ReactNode;
	// One sentence on its own line below the title, in the style of the text below the map
	cardText?: ReactNode;
	// Opens every step's label, e.g. "Everyone"
	stepPrefix?: string;
	// Everyone, extreme poverty, Sub-Saharan Africa, the countries, communities, candidates, recipients: the map shows
	// these seven stages in this order and is fixed to Sierra Leone, Liberia and Ghana. Further steps are left out.
	steps: SelectionFunnelStep[];
	labels: {
		previous: string;
		next: string;
		startOver: string;
		// Under the circle everyone gathers in before the draw
		pool: string;
		// Under the two circles the draw leaves on the map: those still waiting and those picked
		candidates: string;
		recipients: string;
	};
	// Walks through the steps once, until the last one or until someone uses the controls; never with reduced motion
	autoplay?: boolean;
	initialStep?: number;
	// Shows every step's end state at once, as with the system's reduced motion setting
	reducedMotion?: boolean;
};

// The card and the map share these colors: `--funnel-ink` for text and plain dots, `--funnel-accent` for highlights,
// `--funnel-on-ink` for what sits on an ink-colored surface, `--funnel-drawn` for the people the draw picks,
// `--funnel-tick` for their check mark and `--funnel-pool-*` for the mix of people in the pool
const CARD_CLASSES = cn(
	'shadow-overlay overflow-hidden rounded-4xl text-[hsl(var(--funnel-ink))] scheme-dark',
	'bg-[radial-gradient(circle_at_50%_30%,hsl(var(--gradient-button-from))_0%,hsl(var(--foreground))_70%)]',
	'[--funnel-ink:var(--primary-foreground)] [--funnel-accent:var(--cream)] [--funnel-on-ink:var(--foreground)]',
	'[--funnel-drawn:var(--gold)] [--funnel-tick:var(--foreground)]',
	'[--funnel-pool-1:var(--cream)] [--funnel-pool-2:var(--primary-foreground)] [--funnel-pool-3:var(--banner-blue)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
);

// The steps appear one after the other, the whole sentence within about three seconds
const ENTRANCE_STAGGER_MS = 420;

const SWIPE_MIN_PX = 40;

// Each half of the map is one large button; this is the round control it shows. With a mouse it sits at mid-height
// and appears on hover or focus; on touch screens it stays in the bottom corner, off the middle of the map. Keyboard
// focus rings the control rather than framing half the map.
const mapControlVariants = cva(
	[
		'pointer-events-none absolute bottom-0 flex size-11 items-center justify-center rounded-full transition-opacity group-disabled:hidden [&_svg]:size-4',
		'pointer-fine:top-1/2 pointer-fine:bottom-auto pointer-fine:-translate-y-1/2 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:opacity-100',
		'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-[hsl(var(--funnel-accent))]',
	],
	{
		variants: {
			side: { previous: 'left-0', next: 'right-0' },
			tone: {
				outline:
					'border border-[hsl(var(--funnel-ink)/0.6)] bg-[hsl(var(--funnel-on-ink)/0.5)] text-[hsl(var(--funnel-ink))]',
				solid: 'bg-[hsl(var(--funnel-ink))] text-[hsl(var(--funnel-on-ink))]',
			},
		},
		defaultVariants: { tone: 'outline' },
	},
);

const mapHalfClasses = 'group absolute inset-y-0 w-1/2 cursor-pointer outline-none disabled:cursor-default';

// The flags stand for the country names on screen; screen readers get the names instead
const StepLabel = ({ label, flags }: Pick<SelectionFunnelStep, 'label' | 'flags'>) =>
	flags ? (
		// The flags stay on the line of the word before them
		<span className="whitespace-nowrap">
			{label}
			{flags.countries.map(({ code, name }) => (
				<Tooltip key={code}>
					<TooltipTrigger asChild>
						<span className="ml-[0.4em] inline-block align-[-0.12em]">
							<CountryFlag country={code} size="inline" decorative />
						</span>
					</TooltipTrigger>
					<TooltipContent sideOffset={6}>{name}</TooltipContent>
				</Tooltip>
			))}
			<span className="sr-only"> {flags.label}</span>
		</span>
	) : (
		label
	);

const StepSource = ({ source, note }: { source: string; note?: string }) =>
	note ? (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					className="cursor-help underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))]"
				>
					{source}
				</button>
			</TooltipTrigger>
			<TooltipContent size="lg" side="bottom" align="start" sideOffset={6}>
				{note}
			</TooltipContent>
		</Tooltip>
	) : (
		source
	);

/**
 * How Social Income narrows 8 billion people down to the people in its programs. The steps form one sentence, each
 * adding a filter to the one before; below them a dotted globe unrolls into a map that zooms in from the world to
 * three countries, gathers their communities into one pool and draws the recipients.
 */
export const SelectionFunnel = ({
	cardTitle,
	cardText,
	stepPrefix,
	steps,
	labels,
	autoplay = true,
	initialStep = 0,
	reducedMotion: forceReducedMotion = false,
}: SelectionFunnelProps) => {
	const prefersReducedMotion = usePrefersReducedMotion();
	const reducedMotion = forceReducedMotion || prefersReducedMotion;
	const total = Math.min(steps.length, STEP_COUNT);
	const firstStep = Math.max(0, Math.min(initialStep, total - 1));

	const [selectedStep, setSelectedStep] = useState(firstStep);
	// The list may have got shorter since the step was chosen
	const step = Math.max(0, Math.min(selectedStep, total - 1));
	if (selectedStep !== step) {
		setSelectedStep(step);
	}
	// Restarts the progress line each time the step changes
	const [run, setRun] = useState(0);
	const [stopped, setStopped] = useState(false);
	// A pointer over the card or keyboard focus in it holds autoplay, so nothing moves on while someone reads or
	// explores. Each is tracked on its own, so one leaving does not release what the other still holds.
	const [isPointerOver, setIsPointerOver] = useState(false);
	const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false);
	const isHeld = isPointerOver || hasKeyboardFocus;
	// The first time the card is on screen its steps build up, and autoplay starts with them
	const [hasEntered, setHasEntered] = useState(false);
	const [replays, setReplays] = useState(0);
	// One of the numbers does not fit on one line of its column, so all of them show their short form there
	const [hasShortNumbers, setHasShortNumbers] = useState(false);

	const rootRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLOListElement>(null);
	const nextButtonRef = useRef<HTMLButtonElement>(null);
	const swipeRef = useRef<{ x: number; y: number; swiped: boolean } | null>(null);
	const { canvasRef, isInView, isRunning, showStep, redraw } = useSelectionFunnelMap({
		rootRef,
		step,
		reducedMotion,
		labels,
	});

	// Each ruler holds a number on one line. Its width changes with the font, that of its cell with the card; starting
	// over puts a new list in place.
	useEffect(() => {
		const list = listRef.current;
		if (!list) {
			return;
		}
		const rulers = [...list.querySelectorAll<HTMLElement>('[data-slot=number-ruler]')];
		const observer = new ResizeObserver(() =>
			setHasShortNumbers(
				rulers.some((ruler) => {
					const cell = ruler.parentElement;

					return cell !== null && ruler.getBoundingClientRect().width > cell.getBoundingClientRect().width;
				}),
			),
		);
		[list, ...rulers].forEach((element) => observer.observe(element));

		return () => observer.disconnect();
	}, [steps, replays]);

	if (isInView && !hasEntered) {
		setHasEntered(true);
	}
	// The server renders the finished sentence (`static`); once the browser knows the card is off screen, the steps wait
	// out of sight for it to come in
	const entrance = hasEntered ? 'playing' : isInView === null ? 'static' : 'waiting';
	const isPlaying = autoplay && !reducedMotion && !stopped && total > 1;

	// Autoplay carries on from whichever step is chosen, once the pointer and keyboard focus have left the card
	const changeStep = (next: number) => {
		setStopped(false);
		showStep(next);
		setSelectedStep(next);
		setRun((value) => value + 1);
	};

	// The last step, chosen again, draws again
	const selectStep = (index: number) => {
		const isRedraw = index === step && index === DRAW_STEP;
		if (!isRedraw) {
			changeStep(index);

			return;
		}
		setStopped(true);
		redraw();
	};

	const replay = () => {
		changeStep(0);
		setReplays((value) => value + 1);
	};

	const goBack = () => {
		changeStep(step - 1);
		// The back button turns disabled on the first step; focus moves on instead of getting lost
		if (step === 1) {
			nextButtonRef.current?.focus();
		}
	};

	// A sideways swipe on the map moves a step; the tap that would follow it is left out
	const onMapPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		swipeRef.current = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY, swiped: false };
	};

	const onMapPointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const start = swipeRef.current;
		if (!start) {
			return;
		}
		const deltaX = event.clientX - start.x;
		if (Math.abs(deltaX) < SWIPE_MIN_PX || Math.abs(deltaX) < Math.abs(event.clientY - start.y)) {
			return;
		}
		start.swiped = true;
		const next = step + (deltaX < 0 ? 1 : -1);
		if (next >= 0 && next < total) {
			changeStep(next);
		}
	};

	const onMapClick = (action: () => void) => () => {
		if (swipeRef.current?.swiped) {
			swipeRef.current = null;

			return;
		}
		action();
	};

	// The arrow keys move a step from anywhere in the card. Not with a modifier (Alt+Arrow goes back in the browser), and
	// not from a dialog a step's action opens: React passes its keys up through the portal, though it is not in the card.
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey ||
			!(event.target instanceof Node && event.currentTarget.contains(event.target))
		) {
			return;
		}
		const next = step + (event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0);
		if (next !== step && next >= 0 && next < total) {
			event.preventDefault();
			changeStep(next);
		}
	};

	const onBlur = (event: FocusEvent<HTMLDivElement>) => {
		if (!event.currentTarget.contains(event.relatedTarget)) {
			setHasKeyboardFocus(false);
		}
	};

	if (total === 0) {
		return null;
	}

	const shown = steps.slice(0, total);
	const current = shown[step];
	const isLast = step === total - 1;
	// Without any text or action the card ends with the map
	const hasFooter = shown.some((item) => item.text !== undefined || item.action !== undefined);
	const hasBars = shown.every((item) => item.value !== undefined && item.value > 0);
	const barWidths = hasBars ? getBarWidths(shown.map((item) => item.value ?? 0)) : [];

	return (
		<div
			ref={rootRef}
			onPointerEnter={() => setIsPointerOver(true)}
			onPointerLeave={() => setIsPointerOver(false)}
			// Not the focus a mouse click leaves on a button, which would hold autoplay after the pointer has gone
			onFocus={(event) => setHasKeyboardFocus((focused) => focused || event.target.matches(':focus-visible'))}
			onBlur={onBlur}
			onKeyDown={onKeyDown}
			className={CARD_CLASSES}
		>
			{cardTitle || cardText ? (
				<div className="flex flex-col items-center gap-2 border-b border-[hsl(var(--funnel-ink)/0.16)] px-5 py-5 text-center text-balance lg:py-6">
					{cardTitle ? (
						<h3 className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xl font-medium lg:text-2xl">
							{cardTitle}
						</h3>
					) : null}
					{cardText ? <p className="text-lg text-[hsl(var(--funnel-ink)/0.75)] md:text-xl">{cardText}</p> : null}
				</div>
			) : null}
			{/* A new key on starting over plays the build-up again */}
			<ol
				key={replays}
				ref={listRef}
				className={cn(
					// In the row of columns every step shares two rows, so numbers and labels each line up even when one wraps
					'flex flex-col border-b border-[hsl(var(--funnel-ink)/0.16)] lg:grid lg:auto-cols-fr lg:grid-flow-col lg:grid-rows-[auto_auto]',
					hasBars && 'gap-1 px-3 py-4 lg:gap-0 lg:p-0',
				)}
			>
				{shown.map((item, index) => {
					const isActive = index === step;
					// Runs for as long as the step stays, then moves on. The list shows it once per layout, and only the one
					// on screen runs, so the step moves on once.
					const progress = (className: string) => (
						<span
							key={run}
							aria-hidden="true"
							onAnimationEnd={() => (isLast ? setStopped(true) : changeStep(step + 1))}
							className={cn(
								'pointer-events-none absolute origin-left',
								className,
								isPlaying && entrance === 'playing' && 'animate-fill-x',
							)}
							style={
								{
									animationDuration: `${STEP_DURATIONS_MS[step]}ms`,
									animationPlayState: isRunning && !isHeld ? 'running' : 'paused',
								} satisfies CSSProperties
							}
						/>
					);

					return (
						<li
							key={item.label}
							className={cn(
								'relative lg:row-span-2 lg:grid lg:min-w-0 lg:grid-rows-subgrid',
								!reducedMotion && entrance === 'waiting' && 'opacity-0',
								!reducedMotion && entrance === 'playing' && 'animate-rise-in',
							)}
							style={{ animationDelay: `${index * ENTRANCE_STAGGER_MS}ms` }}
						>
							{/* Stacked list only: each bar is shorter than the one above, so every step sits inside the last */}
							{hasBars ? (
								<span
									aria-hidden="true"
									className={cn(
										'pointer-events-none absolute inset-y-0 left-0 max-w-full overflow-hidden rounded-2xl border transition-colors duration-200 motion-reduce:transition-none lg:hidden',
										isActive && 'border-transparent bg-[hsl(var(--funnel-accent)/0.2)]',
										index < step && 'border-transparent bg-[hsl(var(--funnel-ink)/0.09)]',
										// Not reached yet
										index > step && 'border-dashed border-[hsl(var(--funnel-ink)/0.3)]',
									)}
									style={{ width: barWidths[index] }}
								>
									{/* The time left on this step, as a slightly lighter fill that crosses the bar */}
									{isActive ? progress('inset-0 bg-[hsl(var(--funnel-accent)/0.14)]') : null}
								</span>
							) : null}
							<button
								type="button"
								aria-current={isActive ? 'step' : undefined}
								onClick={() => selectStep(index)}
								className={cn(
									'relative flex h-full w-full items-center gap-x-4 py-3 text-left transition-colors lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:items-start lg:px-4 lg:py-5',
									// With bars the bar marks the active step; without them, and in the row of columns, the background does
									hasBars ? 'rounded-2xl px-4 lg:rounded-none' : 'px-5',
									isActive && (hasBars ? 'lg:bg-[hsl(var(--funnel-ink)/0.1)]' : 'bg-[hsl(var(--funnel-ink)/0.1)]'),
									!isActive &&
										(hasBars ? 'lg:hover:bg-[hsl(var(--funnel-ink)/0.05)]' : 'hover:bg-[hsl(var(--funnel-ink)/0.05)]'),
									'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))]',
									// Steps already passed step back, so the row reads as a sequence; less so on a bar, where dim text is
									// hard to read
									index < step &&
										(hasBars
											? 'text-[hsl(var(--funnel-ink)/0.85)] lg:text-[hsl(var(--funnel-ink)/0.55)] lg:[&_[data-slot=country-flag]]:opacity-60'
											: 'text-[hsl(var(--funnel-ink)/0.55)] [&_[data-slot=country-flag]]:opacity-60'),
								)}
							>
								<span
									className={cn(
										'w-32 shrink-0 text-xl leading-tight font-medium tracking-tight text-balance lg:w-auto xl:text-2xl',
										isActive && 'text-[hsl(var(--funnel-accent))]',
									)}
								>
									{item.shortNumber ? (
										<>
											{/* Screen readers keep the full number */}
											<span className={cn(hasShortNumbers && 'lg:sr-only')}>{item.number}</span>
											<span aria-hidden="true" className={cn('hidden', hasShortNumbers && 'lg:inline')}>
												{item.shortNumber}
											</span>
											<span aria-hidden="true" data-slot="number-ruler" className="invisible absolute whitespace-nowrap">
												{item.number}
											</span>
										</>
									) : (
										item.number
									)}
								</span>
								<span className="min-w-0 flex-1 text-base leading-snug font-medium text-balance wrap-break-word lg:mt-1">
									{stepPrefix ? `${stepPrefix} ` : null}
									<span className={cn(isActive && 'text-[hsl(var(--funnel-accent))]')}>
										<StepLabel label={item.label} flags={item.flags} />
									</span>
								</span>
							</button>
							{/* A line under the column; in the stacked list the bar fills instead, so there the line is left out */}
							{isActive
								? progress(cn('inset-x-0 bottom-0 h-0.5 bg-[hsl(var(--funnel-ink)/0.45)]', hasBars && 'hidden lg:block'))
								: null}
						</li>
					);
				})}
			</ol>

			<div className="flex flex-col items-center px-4 pt-5 pb-5 sm:px-6 sm:pb-6 lg:px-10 lg:pb-7">
				{/* `touch-pan-y` leaves vertical scrolling to the page and sideways swipes to the map */}
				<div className="relative w-full touch-pan-y" onPointerDown={onMapPointerDown} onPointerUp={onMapPointerUp}>
					{/* Decorative: the list above and the text below say everything the map shows */}
					<div aria-hidden="true">
						<canvas ref={canvasRef} className="block aspect-video w-full md:aspect-[5/2]" />
					</div>
					<button
						type="button"
						aria-label={labels.previous}
						disabled={step === 0}
						onClick={onMapClick(goBack)}
						className={cn(mapHalfClasses, 'left-0')}
					>
						<span className={mapControlVariants({ side: 'previous' })}>
							<ArrowLeft aria-hidden />
						</span>
					</button>
					<button
						ref={nextButtonRef}
						type="button"
						aria-label={isLast ? labels.startOver : (current.nextLabel ?? labels.next)}
						onClick={onMapClick(isLast ? replay : () => changeStep(step + 1))}
						className={cn(mapHalfClasses, 'right-0')}
					>
						<span className={mapControlVariants({ side: 'next', tone: isLast ? 'solid' : 'outline' })}>
							{isLast ? <RotateCcw aria-hidden /> : <ArrowRight aria-hidden />}
						</span>
					</button>
				</div>

				{/* Quiet while the steps play on their own, so screen readers are not interrupted every few seconds */}
				<p aria-live={isPlaying ? 'off' : 'polite'} className="sr-only">
					{current.number} {stepPrefix} {current.label} {current.flags?.label}
				</p>

				{/* Every step sits in the same cell, invisible but the current one, so the tallest sets the height */}
				{hasFooter ? (
					<div className="mt-4 grid w-full border-t border-[hsl(var(--funnel-ink)/0.14)] pt-6">
						{shown.map((item, index) => (
							// On wide screens the text runs on beside the number
							<div
								key={item.label}
								aria-hidden={index !== step}
								className={cn(
									'relative col-start-1 row-start-1 flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-6',
									index !== step && 'invisible',
								)}
							>
								<div className="relative lg:static lg:shrink-0">
									<p className="text-3xl leading-none font-medium tracking-tight md:text-5xl">{item.number}</p>
									{item.source ? (
										// On narrow screens at the right, level with the middle of the number; on wide ones above the line, under the map
										<p className="absolute top-1/2 right-0 -translate-y-1/2 text-xs text-[hsl(var(--funnel-ink)/0.75)] lg:-top-6 lg:right-auto lg:left-0 lg:-translate-y-full lg:pb-4">
											<StepSource source={item.source} note={item.sourceNote} />
										</p>
									) : null}
								</div>
								{/* The text carries on from the number as one sentence; a step's action sits to its right */}
								<div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 lg:flex-1">
									<p
										className={cn(
											'text-lg text-[hsl(var(--funnel-ink)/0.75)] md:text-xl [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[hsl(var(--funnel-accent))] [&_a:hover]:text-[hsl(var(--funnel-ink))] [&_strong]:font-medium [&_strong]:text-[hsl(var(--funnel-accent))]',
											item.action ? 'lg:max-w-xl' : 'lg:max-w-2xl',
										)}
									>
										{item.text}
									</p>
									{item.action ? <div className="shrink-0">{item.action}</div> : null}
								</div>
							</div>
						))}
					</div>
				) : null}
			</div>
		</div>
	);
};
