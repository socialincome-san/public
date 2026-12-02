'use client';

import { cva } from 'class-variance-authority';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useRef, useState, type CSSProperties, type FocusEvent } from 'react';
import { cn } from '../../../cn';
import { usePrefersReducedMotion } from '../../../use-media-query';
import { Button } from '../../actions/button/button';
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
	text: string;
	// Where the number comes from, small below the text, e.g. "World Bank"
	source?: string;
	// What exactly the source counted and for which year; a tooltip on the source
	sourceNote?: string;
	// Round flags after the label, each with its country's name on hover; `label` names them all for screen readers
	flags?: { countries: { code: string; name: string }[]; label: string };
	// Read out for the next button, e.g. "Next: in Sub-Saharan Africa"; falls back to `labels.next`
	nextLabel?: string;
};

type Appearance = 'dark' | 'light';

type SelectionFunnelProps = {
	title: string;
	description?: string;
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
// `--funnel-drawn` for the people the draw picks, `--funnel-tick` for their check mark and `--funnel-pool-*` for the mix of people in the pool
const cardVariants = cva('shadow-overlay overflow-hidden rounded-4xl text-[hsl(var(--funnel-ink))]', {
	variants: {
		appearance: {
			dark: [
				'bg-[radial-gradient(circle_at_50%_30%,hsl(var(--gradient-button-from))_0%,hsl(var(--foreground))_70%)] scheme-dark',
				'[--funnel-ink:var(--primary-foreground)] [--funnel-accent:var(--cream)] [--funnel-drawn:var(--gold)] [--funnel-tick:var(--foreground)]',
				'[--funnel-pool-1:var(--cream)] [--funnel-pool-2:var(--primary-foreground)] [--funnel-pool-3:var(--banner-blue)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
			light: [
				'border-border border bg-[radial-gradient(circle_at_50%_30%,hsl(var(--highlight))_0%,hsl(var(--background))_70%)] scheme-light',
				'[--funnel-ink:var(--foreground)] [--funnel-accent:var(--gradient-button-from)] [--funnel-drawn:var(--gold)] [--funnel-tick:var(--foreground)]',
				'[--funnel-pool-1:var(--gradient-button-from)] [--funnel-pool-2:var(--foreground)] [--funnel-pool-3:var(--gradient-card-from)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
		},
	},
});

// The steps appear one after the other, the whole sentence within about three seconds
const ENTRANCE_STAGGER_MS = 420;

// The flags stand for the country names on screen; screen readers get the names instead
const StepLabel = ({ label, flags }: Pick<SelectionFunnelStep, 'label' | 'flags'>) =>
	flags ? (
		// The flags stay on the line of the word before them
		<span className="whitespace-nowrap">
			{label}
			{flags.countries.map(({ code, name }) => (
				<span key={code} title={name} className="ml-[0.25em] inline-block align-[-0.12em]">
					<CountryFlag country={code} size="inline" decorative />
				</span>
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
	const isDark = appearance === 'dark';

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
				className={cardVariants({ appearance })}
			>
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
										'flex h-full w-full items-baseline gap-x-4 px-5 py-3 text-left transition-colors lg:flex-col lg:px-4 lg:pt-5 lg:pb-5',
										'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))]',
										isActive ? 'bg-[hsl(var(--funnel-ink)/0.1)]' : 'hover:bg-[hsl(var(--funnel-ink)/0.05)]',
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
					{/* Decorative: the list above and the text below say everything the map shows */}
					<div aria-hidden="true" className="w-full">
						<canvas ref={canvasRef} className="block aspect-video w-full md:aspect-[5/2]" />
					</div>

					{/* Quiet while the steps play on their own, so screen readers are not interrupted every few seconds */}
					<p aria-live={isPlaying ? 'off' : 'polite'} className="sr-only">
						{current.number} {current.label} {current.flags?.label}
					</p>

					<div className="mt-4 flex w-full flex-col gap-6 border-t border-[hsl(var(--funnel-ink)/0.14)] pt-6 sm:flex-row sm:items-start sm:justify-between sm:gap-10">
						{/* Every step sits in the same cell, invisible but the current one, so the tallest sets the height */}
						<div className="grid max-w-4xl min-w-0">
							{shown.map((item, index) => (
								<div
									key={item.label}
									aria-hidden={index !== step}
									className={cn('relative col-start-1 row-start-1 flex flex-col', index !== step && 'invisible')}
								>
									{/* One sentence: the number, then what it means for us */}
									<p className="text-lg text-[hsl(var(--funnel-ink)/0.85)] md:text-xl">
										<span className="mb-2 block text-3xl leading-none font-medium tracking-tight text-[hsl(var(--funnel-ink))] md:text-5xl">
											{item.number}
										</span>
										{item.text}
									</p>
									{item.source ? (
										// On phones in the corner next to the number, which saves a line
										<p className="absolute top-0 right-0 text-xs text-[hsl(var(--funnel-ink)/0.75)] sm:static sm:mt-3">
											<StepSource source={item.source} note={item.sourceNote} />
										</p>
									) : null}
								</div>
							))}
						</div>

						<div className="flex shrink-0 items-center justify-between gap-3">
							<Button
								variant={isDark ? 'outline-inverse' : 'outline'}
								size="icon-xl"
								aria-label={labels.previous}
								disabled={step === 0}
								onClick={goBack}
							>
								<ArrowLeft aria-hidden />
							</Button>
							{isLast ? (
								<Button variant={isDark ? 'secondary' : 'foreground'} onClick={replay}>
									{labels.startOver}
								</Button>
							) : (
								<Button
									ref={nextButtonRef}
									variant={isDark ? 'secondary' : 'foreground'}
									size="icon-xl"
									aria-label={current.nextLabel ?? labels.next}
									onClick={() => changeStep(step + 1, true)}
								>
									<ArrowRight aria-hidden />
								</Button>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
