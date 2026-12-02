'use client';

import { cva } from 'class-variance-authority';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import {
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
import { SectionHeading } from '../../layout/section-heading/section-heading';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { CountryFlag } from '../country-flag/country-flag';
import { DRAW_STEP, STEP_COUNT, STEP_DURATIONS_MS } from './selection-funnel-steps';
import { useSelectionFunnelMap } from './use-selection-funnel-map';

export type SelectionFunnelStep = {
	// One more filter on the step before, so the labels read as one sentence: "Everyone", "living in extreme
	// poverty", "in Sub-Saharan Africa". Without the leading ellipsis; the card adds it.
	label: string;
	number: string;
	// Carries on from the number below the map, e.g. "of them live in extreme poverty, on less than $3 a day."
	// Links in it are underlined; `<strong>` marks the sentence that leads on to the next step.
	text: ReactNode;
	// Where the number comes from, small below the text, e.g. "World Bank"
	source?: string;
	// What exactly the source counted and for which year; a tooltip on the source
	sourceNote?: string;
	// Round flags after the label, each with its country's name in a tooltip; `label` names them all for screen readers
	flags?: { countries: { code: string; name: string }[]; label: string };
	// Read out for the next button, e.g. "Next: in Sub-Saharan Africa"; falls back to `labels.next`
	nextLabel?: string;
};

type Appearance = 'dark' | 'light';

type SelectionFunnelProps = {
	title: string;
	description?: string;
	// A line across the top of the card that names what the steps show; `<strong>` in it stands out
	cardTitle?: ReactNode;
	// Everyone, extreme poverty, Sub-Saharan Africa, the countries, communities, candidates, recipients: the map shows
	// these seven stages in this order and is fixed to Sierra Leone, Liberia and Ghana. Further steps are left out.
	steps: SelectionFunnelStep[];
	labels: {
		previous: string;
		next: string;
		startOver: string;
	};
	appearance?: Appearance;
	// Walks through the steps once, until the last one or until someone uses the controls; never with reduced motion
	autoplay?: boolean;
	initialStep?: number;
	// Shows every step's end state at once, as with the system's reduced motion setting
	reducedMotion?: boolean;
};

// The card and the map share these colors: `--funnel-ink` for text and plain dots, `--funnel-accent` for highlights,
// `--funnel-on-ink` for what sits on an ink-colored surface, `--funnel-drawn` for the people the draw picks, `--funnel-tick` for their check mark and `--funnel-pool-*` for the mix of people in the pool
const cardVariants = cva('shadow-overlay overflow-hidden rounded-4xl text-[hsl(var(--funnel-ink))]', {
	variants: {
		appearance: {
			dark: [
				'bg-[radial-gradient(circle_at_50%_30%,hsl(var(--gradient-button-from))_0%,hsl(var(--foreground))_70%)] scheme-dark',
				'[--funnel-ink:var(--primary-foreground)] [--funnel-accent:var(--cream)] [--funnel-drawn:var(--gold)] [--funnel-tick:var(--foreground)]',
				'[--funnel-on-ink:var(--foreground)]',
				'[--funnel-pool-1:var(--cream)] [--funnel-pool-2:var(--primary-foreground)] [--funnel-pool-3:var(--banner-blue)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
			light: [
				'border-border border bg-[radial-gradient(circle_at_50%_30%,hsl(var(--highlight))_0%,hsl(var(--background))_70%)] scheme-light',
				'[--funnel-ink:var(--foreground)] [--funnel-accent:var(--gradient-button-from)] [--funnel-drawn:var(--gold)] [--funnel-tick:var(--foreground)]',
				'[--funnel-on-ink:var(--background)]',
				'[--funnel-pool-1:var(--gradient-button-from)] [--funnel-pool-2:var(--foreground)] [--funnel-pool-3:var(--gradient-card-from)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
		},
	},
});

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
	title,
	description,
	cardTitle,
	steps,
	labels,
	appearance = 'dark',
	autoplay = true,
	initialStep = 0,
	reducedMotion: forceReducedMotion = false,
}: SelectionFunnelProps) => {
	const prefersReducedMotion = usePrefersReducedMotion();
	const reducedMotion = forceReducedMotion || prefersReducedMotion;
	const total = Math.min(steps.length, STEP_COUNT);
	const firstStep = Math.max(0, Math.min(initialStep, total - 1));

	const [step, setStep] = useState(firstStep);
	// Restarts the progress line each time the step changes
	const [run, setRun] = useState(0);
	const [stopped, setStopped] = useState(false);
	// Pointer or keyboard focus on the card holds autoplay, so nothing moves on while someone reads or explores
	const [isHeld, setIsHeld] = useState(false);
	// The first time the card is on screen its steps build up, and autoplay starts with them
	const [hasEntered, setHasEntered] = useState(false);
	const [replays, setReplays] = useState(0);

	const rootRef = useRef<HTMLDivElement>(null);
	const nextButtonRef = useRef<HTMLButtonElement>(null);
	const swipeRef = useRef<{ x: number; y: number; swiped: boolean } | null>(null);
	const { canvasRef, isInView, isRunning, showStep, redraw } = useSelectionFunnelMap({
		rootRef,
		initialStep: firstStep,
		reducedMotion,
		appearance,
	});

	if (isInView && !hasEntered) {
		setHasEntered(true);
	}
	// The server renders the finished sentence (`static`); once the browser knows the card is off screen, the steps wait
	// out of sight for it to come in
	const entrance = hasEntered ? 'playing' : isInView === null ? 'static' : 'waiting';
	const isPlaying = autoplay && !reducedMotion && !stopped && total > 1;

	const changeStep = (next: number, byUser: boolean) => {
		if (byUser) {
			setStopped(true);
		}
		showStep(next);
		setStep(next);
		setRun((value) => value + 1);
	};

	// The last step, chosen again, draws again
	const selectStep = (index: number) => {
		const isRedraw = index === step && index === DRAW_STEP;
		if (!isRedraw) {
			changeStep(index, true);

			return;
		}
		setStopped(true);
		redraw();
	};

	const replay = () => {
		changeStep(0, false);
		setStopped(false);
		setReplays((value) => value + 1);
	};

	const goBack = () => {
		changeStep(step - 1, true);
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
			changeStep(next, true);
		}
	};

	const onMapClick = (action: () => void) => () => {
		if (swipeRef.current?.swiped) {
			swipeRef.current = null;

			return;
		}
		action();
	};

	// The arrow keys move a step from anywhere in the card
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const next = step + (event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0);
		if (next !== step && next >= 0 && next < total) {
			event.preventDefault();
			changeStep(next, true);
		}
	};

	const onBlur = (event: FocusEvent<HTMLDivElement>) => {
		if (!event.currentTarget.contains(event.relatedTarget)) {
			setIsHeld(false);
		}
	};

	if (total === 0) {
		return null;
	}

	const shown = steps.slice(0, total);
	const current = shown[step];
	const isLast = step === total - 1;

	return (
		<div ref={rootRef} className="flex flex-col gap-10 md:gap-14">
			<div className="grid gap-4 md:grid-cols-2 md:gap-12">
				<SectionHeading align="left">{title}</SectionHeading>
				{description ? <p className="text-foreground text-lg md:pt-2">{description}</p> : null}
			</div>

			<div
				onPointerEnter={() => setIsHeld(true)}
				onPointerLeave={() => setIsHeld(false)}
				onFocus={() => setIsHeld(true)}
				onBlur={onBlur}
				onKeyDown={onKeyDown}
				className={cardVariants({ appearance })}
			>
				{cardTitle ? (
					<h3 className="border-b border-[hsl(var(--funnel-ink)/0.16)] px-5 py-5 text-center text-xl font-normal text-balance lg:py-6 lg:text-2xl [&_strong]:font-medium">
						{cardTitle}
					</h3>
				) : null}
				{/* A new key on starting over plays the build-up again */}
				<ol key={replays} className="flex flex-col border-b border-[hsl(var(--funnel-ink)/0.16)] lg:flex-row">
					{shown.map((item, index) => {
						const isActive = index === step;

						return (
							<li
								key={item.label}
								className={cn(
									'relative lg:min-w-0 lg:flex-1',
									!reducedMotion && entrance === 'waiting' && 'opacity-0',
									!reducedMotion && entrance === 'playing' && 'animate-rise-in',
								)}
								style={{ animationDelay: `${index * ENTRANCE_STAGGER_MS}ms` }}
							>
								<button
									type="button"
									aria-current={isActive ? 'step' : undefined}
									onClick={() => selectStep(index)}
									className={cn(
										'flex h-full w-full items-center gap-x-4 px-5 py-3 text-left transition-colors lg:flex-col lg:items-start lg:px-4 lg:pt-5 lg:pb-5',
										'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))]',
										isActive ? 'bg-[hsl(var(--funnel-ink)/0.1)]' : 'hover:bg-[hsl(var(--funnel-ink)/0.05)]',
										// Steps already passed step back, so the row reads as a sequence
										index < step && 'text-[hsl(var(--funnel-ink)/0.55)] [&_[data-slot=country-flag]]:opacity-60',
									)}
								>
									<span
										className={cn(
											'w-32 shrink-0 text-xl leading-tight font-medium tracking-tight text-balance lg:min-h-[2lh] lg:w-auto xl:text-2xl',
											isActive && 'text-[hsl(var(--funnel-accent))]',
										)}
									>
										{item.number}
									</span>
									<span className="min-w-0 flex-1 text-base leading-snug font-medium text-balance wrap-break-word lg:mt-1 lg:w-full">
										{/* Hidden from screen readers, which would read it as "dot dot dot" */}
										{index > 0 ? (
											<span aria-hidden="true" className="text-[hsl(var(--funnel-ink)/0.5)]">
												…{' '}
											</span>
										) : null}
										<StepLabel label={item.label} flags={item.flags} />
									</span>
								</button>
								{isActive ? (
									<span
										key={run}
										aria-hidden="true"
										onAnimationEnd={() => (isLast ? setStopped(true) : changeStep(step + 1, false))}
										className={cn(
											'pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[hsl(var(--funnel-ink)/0.45)]',
											isPlaying && entrance === 'playing' && 'animate-fill-x',
										)}
										style={
											{
												animationDuration: `${STEP_DURATIONS_MS[step]}ms`,
												animationPlayState: isRunning && !isHeld ? 'running' : 'paused',
											} satisfies CSSProperties
										}
									/>
								) : null}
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
							onClick={onMapClick(isLast ? replay : () => changeStep(step + 1, true))}
							className={cn(mapHalfClasses, 'right-0')}
						>
							<span className={mapControlVariants({ side: 'next', tone: isLast ? 'solid' : 'outline' })}>
								{isLast ? <RotateCcw aria-hidden /> : <ArrowRight aria-hidden />}
							</span>
						</button>
					</div>

					{/* Quiet while the steps play on their own, so screen readers are not interrupted every few seconds */}
					<p aria-live={isPlaying ? 'off' : 'polite'} className="sr-only">
						{current.number} {current.label} {current.flags?.label}
					</p>

					{/* Every step sits in the same cell, invisible but the current one, so the tallest sets the height */}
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
										<p className="absolute top-1/2 right-0 -translate-y-1/2 text-xs text-[hsl(var(--funnel-ink)/0.75)] lg:-top-6 lg:right-auto lg:left-0 lg:-translate-y-full lg:pb-2">
											<StepSource source={item.source} note={item.sourceNote} />
										</p>
									) : null}
								</div>
								{/* Carries on from the number as one sentence */}
								<p className="text-lg text-[hsl(var(--funnel-ink)/0.75)] md:text-xl lg:max-w-2xl [&_a]:text-[hsl(var(--funnel-ink))] [&_a]:underline [&_a]:underline-offset-4 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[hsl(var(--funnel-accent))] [&_a:hover]:text-[hsl(var(--funnel-accent))] [&_strong]:font-medium [&_strong]:text-[hsl(var(--funnel-accent))] [&_strong_a]:text-inherit [&_strong_a:hover]:text-[hsl(var(--funnel-ink))]">
									{item.text}
								</p>
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
};
