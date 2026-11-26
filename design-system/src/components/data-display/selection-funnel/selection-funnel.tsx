'use client';

import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva } from 'class-variance-authority';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react';
import { cn } from '../../../cn';
import { usePrefersReducedMotion } from '../../../use-media-query';
import { Button } from '../../actions/button/button';
import { SectionHeading } from '../../layout/section-heading/section-heading';
import { Badge } from '../badge/badge';
import { easeInOutCubic, followCamera, type CameraMotion } from './selection-funnel-projection';
import { createScene, drawFrame, type Palette, type Scene } from './selection-funnel-renderer';
import {
	CROSSFADE_MS,
	DRAW_STEP,
	INTRO,
	POOL_GATHER_MS,
	POOL_STEP,
	STEP_CAMERAS,
	STEP_COUNT,
	STEP_DURATIONS_MS,
} from './selection-funnel-steps';

export type SelectionFunnelStep = {
	name: string;
	// Why this step narrows it down, e.g. "Continent"; leads the text
	kind?: string;
	number: string;
	label: string;
	// Shown above the map; the reason for the step in one or two lines
	caption: string;
	text: string;
	sourceHref?: string;
	// Above the caption, e.g. "Step 3/7"
	position: string;
	// Read out for the next button, e.g. "Next: Communities"; falls back to `labels.next`
	nextLabel?: string;
};

type Appearance = 'dark' | 'light';

type SelectionFunnelProps = {
	title: string;
	description?: string;
	// World, Africa, Sub-Saharan Africa, the countries, communities, pool, draw: the map shows these seven stages
	// in this order and is fixed to Sierra Leone, Liberia and Ghana. Steps beyond the seventh are left out.
	steps: SelectionFunnelStep[];
	// Shown while the globe turns at the start
	introCaption?: string;
	labels: {
		previous: string;
		next: string;
		startOver: string;
		source: string;
		// Above the row of program circles in the last step
		programs: string;
	};
	appearance?: Appearance;
	// Walks through the steps on its own until someone uses the controls; never with reduced motion
	autoplay?: boolean;
	initialStep?: number;
	// Shows every step's end state at once, as with the system's reduced motion setting
	reducedMotion?: boolean;
};

type Animation = {
	// Milliseconds the map has been on screen; everything is timed on it, so it all pauses together
	clock: number;
	camera: CameraMotion;
	previousStep: number;
	stepChangedAt: number;
	introStart: number | null;
	introPending: boolean;
	gather: number;
	lift: number;
	drawStart: number;
	drawMs: number;
	drawSeed: number;
	drawVisibility: number;
};

// The card and the map share these colors: `--funnel-ink` for text and plain dots, `--funnel-accent` for highlights,
// `--funnel-drawn` for the people the draw picks and `--funnel-pool-*` for the mix of people in the pool
const cardVariants = cva('shadow-overlay overflow-hidden rounded-4xl text-[hsl(var(--funnel-ink))]', {
	variants: {
		appearance: {
			dark: [
				'bg-[radial-gradient(circle_at_50%_30%,hsl(var(--gradient-button-from))_0%,hsl(var(--foreground))_70%)] scheme-dark',
				'[--funnel-ink:var(--primary-foreground)] [--funnel-accent:var(--cream)] [--funnel-drawn:var(--gold)]',
				'[--funnel-pool-1:var(--cream)] [--funnel-pool-2:var(--primary-foreground)] [--funnel-pool-3:var(--banner-blue)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
			light: [
				'border-border border bg-[radial-gradient(circle_at_50%_30%,hsl(var(--highlight))_0%,hsl(var(--background))_70%)] scheme-light',
				'[--funnel-ink:var(--foreground)] [--funnel-accent:var(--gradient-button-from)] [--funnel-drawn:var(--gold)]',
				'[--funnel-pool-1:var(--gradient-button-from)] [--funnel-pool-2:var(--foreground)] [--funnel-pool-3:var(--gradient-card-from)] [--funnel-pool-4:var(--gradient-button-to)] [--funnel-pool-5:var(--sand)]',
			],
		},
	},
});

const readPalette = (element: Element): Palette => {
	const styles = getComputedStyle(element);
	const read = (property: string) => styles.getPropertyValue(property).trim();

	return {
		ink: read('--funnel-ink'),
		accent: read('--funnel-accent'),
		drawn: read('--funnel-drawn'),
		pool1: read('--funnel-pool-1'),
		pool2: read('--funnel-pool-2'),
		pool3: read('--funnel-pool-3'),
		pool4: read('--funnel-pool-4'),
		pool5: read('--funnel-pool-5'),
	};
};

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

const moveTowards = (value: number, target: number, amount: number) =>
	value < target ? Math.min(target, value + amount) : Math.max(target, value - amount);

const STILL = { lon: 0, lat: 0, zoom: 0 };

/**
 * How Social Income narrows 8 billion people down to the people in its programs, one step at a time: a dotted globe
 * unrolls into a map that zooms in from the world to three countries, gathers their communities into one pool and
 * draws the recipients. Every number and reason on the map is also in the text.
 */
export const SelectionFunnel = ({
	title,
	description,
	steps,
	introCaption,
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
	// Only while the globe intro actually plays, never with reduced motion or before the map runs
	const [showIntroCaption, setShowIntroCaption] = useState(false);
	const [scene, setScene] = useState<Scene | null>(null);
	const [isNear, setIsNear] = useState(false);
	const [isInView, setIsInView] = useState(false);
	const [isPageVisible, setIsPageVisible] = useState(true);

	const rootRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const tabListRef = useRef<HTMLDivElement>(null);
	const nextButtonRef = useRef<HTMLButtonElement>(null);
	// Whether the draw tab was already selected when the pointer went down on it
	const drawTabWasActiveRef = useRef(false);
	const paletteRef = useRef<Palette | null>(null);
	const stepRef = useRef(firstStep);
	const reducedMotionRef = useRef(reducedMotion);
	const animationRef = useRef<Animation>({
		clock: 0,
		camera: { camera: STEP_CAMERAS[firstStep], velocity: STILL },
		previousStep: firstStep,
		stepChangedAt: -CROSSFADE_MS,
		introStart: null,
		introPending: firstStep === 0,
		gather: firstStep >= POOL_STEP ? 1 : 0,
		lift: firstStep === DRAW_STEP ? 1 : 0,
		drawStart: 0,
		drawMs: 0,
		drawSeed: newSeed(),
		drawVisibility: firstStep === DRAW_STEP ? 1 : 0,
	});

	const isRunning = scene !== null && isInView && isPageVisible;
	const isPlaying = autoplay && !reducedMotion && !stopped && total > 1;

	useEffect(() => {
		reducedMotionRef.current = reducedMotion;
	}, [reducedMotion]);

	// Loads the dots once the card comes close, and runs the map only while it is on screen and the tab visible
	useEffect(() => {
		const root = rootRef.current;
		if (!root) {
			return;
		}
		const nearObserver = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					setIsNear(true);
					nearObserver.disconnect();
				}
			},
			{ rootMargin: '600px 0px' },
		);
		const viewObserver = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold: 0.15 });
		nearObserver.observe(root);
		viewObserver.observe(root);
		const onVisibilityChange = () => setIsPageVisible(document.visibilityState === 'visible');
		onVisibilityChange();
		document.addEventListener('visibilitychange', onVisibilityChange);

		return () => {
			nearObserver.disconnect();
			viewObserver.disconnect();
			document.removeEventListener('visibilitychange', onVisibilityChange);
		};
	}, []);

	useEffect(() => {
		if (!isNear) {
			return;
		}
		let cancelled = false;
		void import('./selection-funnel-dots.json').then(({ default: dots }) => {
			const canvas = canvasRef.current;
			if (!cancelled && canvas) {
				setScene(createScene(dots, getComputedStyle(canvas).fontFamily));
			}
		});

		return () => {
			cancelled = true;
		};
	}, [isNear]);

	// The map takes its colors from the card, also after the appearance changes
	useEffect(() => {
		if (canvasRef.current) {
			paletteRef.current = readPalette(canvasRef.current);
		}
	}, [appearance]);

	const changeStep = (next: number, byUser: boolean) => {
		if (byUser) {
			setStopped(true);
		}
		const animation = animationRef.current;
		const previous = stepRef.current;
		animation.previousStep = previous;
		animation.stepChangedAt = animation.clock;
		if (next === 0) {
			// The globe intro plays again from a clean map
			animation.introPending = true;
			animation.previousStep = 0;
			animation.camera = { camera: STEP_CAMERAS[0], velocity: STILL };
			animation.gather = 0;
			animation.lift = 0;
			animation.drawVisibility = 0;
		} else {
			// Leaving during the intro lays the map flat at once
			animation.introPending = false;
			animation.introStart = null;
			setShowIntroCaption(false);
		}
		if (next === DRAW_STEP) {
			animation.drawSeed = newSeed();
			// Coming from further away, the pool forms first
			animation.drawStart = animation.clock + (previous >= POOL_STEP ? 300 : 1500);
		}
		stepRef.current = next;
		setStep(next);
		setRun((value) => value + 1);
	};

	// The draw tab, clicked again, draws again. Radix selects a tab on pointer down, so a click counts only if the
	// tab was selected before it; a keyboard click (detail 0) on the selected tab always counts.
	const redraw = (event: MouseEvent<HTMLButtonElement>) => {
		const wasActive = event.detail === 0 ? stepRef.current === DRAW_STEP : drawTabWasActiveRef.current;
		if (!wasActive) {
			return;
		}
		setStopped(true);
		const animation = animationRef.current;
		animation.drawSeed = newSeed();
		animation.drawStart = animation.clock + 300;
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

	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext('2d');
		if (!isRunning || !canvas || !context || !scene) {
			return;
		}
		const palette = paletteRef.current ?? readPalette(canvas);
		paletteRef.current = palette;
		let frameId = 0;
		let last = performance.now();

		const tick = (now: number) => {
			// A long gap (a dropped frame, a background tab) does not jump the animation
			const elapsed = Math.min(now - last, 50);
			last = now;
			const reduced = reducedMotionRef.current;
			const animation = animationRef.current;
			const currentStep = stepRef.current;
			animation.clock += elapsed;

			const ratio = window.devicePixelRatio || 1;
			const width = canvas.clientWidth;
			const height = canvas.clientHeight;
			if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
				canvas.width = Math.round(width * ratio);
				canvas.height = Math.round(height * ratio);
			}
			context.setTransform(ratio, 0, 0, ratio, 0, 0);

			if (animation.introPending) {
				animation.introPending = false;
				animation.introStart = reduced ? null : animation.clock;
				setShowIntroCaption(!reduced);
			}
			const introElapsed = animation.introStart === null ? null : animation.clock - animation.introStart;
			// The intro caption stays a little longer than the globe
			if (introElapsed !== null && introElapsed >= INTRO.captionMs) {
				animation.introStart = null;
				setShowIntroCaption(false);
			}
			const introMs = introElapsed !== null && introElapsed < INTRO.spinMs + INTRO.unrollMs ? introElapsed : null;

			const target = STEP_CAMERAS[currentStep];
			animation.camera =
				reduced || introMs !== null ? { camera: target, velocity: STILL } : followCamera(animation.camera, target, elapsed);
			const amount = (duration: number) => (reduced ? 1 : elapsed / duration);
			animation.gather = moveTowards(animation.gather, currentStep >= POOL_STEP ? 1 : 0, amount(POOL_GATHER_MS));
			animation.lift = moveTowards(animation.lift, currentStep === DRAW_STEP ? 1 : 0, amount(900));
			animation.drawVisibility = moveTowards(animation.drawVisibility, currentStep === DRAW_STEP ? 1 : 0, amount(600));
			if (currentStep === DRAW_STEP) {
				animation.drawMs = reduced ? Number.MAX_SAFE_INTEGER : animation.clock - animation.drawStart;
			}

			drawFrame(context, scene, {
				viewport: { width, height },
				palette: paletteRef.current ?? palette,
				camera: animation.camera.camera,
				step: currentStep,
				previousStep: animation.previousStep,
				fade: reduced ? 1 : easeInOutCubic((animation.clock - animation.stepChangedAt) / CROSSFADE_MS),
				introMs,
				gather: animation.gather,
				lift: animation.lift,
				draw: { ms: animation.drawMs, seed: animation.drawSeed, visibility: animation.drawVisibility },
				programsLabel: labels.programs,
			});
			frameId = requestAnimationFrame(tick);
		};
		frameId = requestAnimationFrame(tick);

		return () => cancelAnimationFrame(frameId);
	}, [isRunning, scene, labels.programs]);

	// On narrow screens the active tab moves to the left edge, so the next ones stay in sight
	useEffect(() => {
		const list = tabListRef.current;
		const tab = list?.querySelector<HTMLElement>('[data-state="active"]');
		if (list && tab && list.scrollWidth > list.clientWidth) {
			list.scrollTo({ left: tab.offsetLeft, behavior: reducedMotionRef.current ? 'auto' : 'smooth' });
		}
	}, [step]);

	if (total === 0) {
		return null;
	}

	const current = steps[step];
	const isLast = step === total - 1;
	const caption = showIntroCaption && introCaption ? introCaption : current.caption;
	const isDark = appearance === 'dark';

	return (
		<div ref={rootRef} className="flex flex-col gap-10 md:gap-14">
			<div className="grid gap-4 md:grid-cols-2 md:gap-12">
				<SectionHeading align="left">{title}</SectionHeading>
				{description ? <p className="text-foreground text-lg md:pt-2">{description}</p> : null}
			</div>

			<TabsPrimitive.Root
				value={String(step)}
				onValueChange={(value) => changeStep(Number(value), true)}
				onPointerEnter={() => setIsHeld(true)}
				onPointerLeave={() => setIsHeld(false)}
				onFocus={() => setIsHeld(true)}
				onBlur={onBlur}
				className={cardVariants({ appearance })}
			>
				<TabsPrimitive.List
					ref={tabListRef}
					className="relative flex [scrollbar-width:none] overflow-x-auto border-b border-[hsl(var(--funnel-ink)/0.16)] [&::-webkit-scrollbar]:hidden"
				>
					{steps.slice(0, total).map((item, index) => {
						const isActive = index === step;

						return (
							<TabsPrimitive.Trigger
								key={item.name}
								value={String(index)}
								onPointerDown={() => {
									drawTabWasActiveRef.current = stepRef.current === DRAW_STEP;
								}}
								onClick={index === DRAW_STEP ? redraw : undefined}
								className={cn(
									'relative flex min-w-[150px] flex-1 flex-col items-center overflow-hidden px-5 pt-8 pb-4.5 text-center transition-colors',
									'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))]',
									isActive ? 'bg-[hsl(var(--funnel-ink)/0.08)]' : 'hover:bg-[hsl(var(--funnel-ink)/0.04)]',
								)}
							>
								<span
									className={cn(
										'text-base leading-tight font-medium hyphens-auto lg:text-lg',
										!isActive && 'text-[hsl(var(--funnel-ink)/0.55)]',
									)}
								>
									{item.name}
								</span>
								<span
									className={cn(
										'mt-auto pt-2 text-sm font-medium',
										isActive ? 'text-[hsl(var(--funnel-accent))]' : 'text-[hsl(var(--funnel-ink)/0.45)]',
									)}
								>
									{item.number}
								</span>
								{isActive ? (
									<span
										key={run}
										aria-hidden="true"
										onAnimationEnd={() => changeStep((step + 1) % total, false)}
										className={cn(
											'absolute inset-x-0 bottom-0 h-0.5 origin-left bg-[hsl(var(--funnel-ink)/0.45)]',
											isPlaying && 'animate-fill-x',
										)}
										style={
											{
												animationDuration: `${STEP_DURATIONS_MS[step]}ms`,
												animationPlayState: isRunning && !isHeld ? 'running' : 'paused',
											} satisfies CSSProperties
										}
									/>
								) : null}
							</TabsPrimitive.Trigger>
						);
					})}
				</TabsPrimitive.List>

				<TabsPrimitive.Content
					value={String(step)}
					className="flex flex-col items-center px-4 pt-5 pb-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[hsl(var(--funnel-accent))] sm:px-6 sm:pb-8 lg:px-10 lg:pb-10"
				>
					<Badge variant="tint" size="lg">
						{current.position}
					</Badge>
					{/* Every caption sits in the same cell, invisible but the current one, so the map never moves */}
					<div className="mt-4 grid max-w-3xl text-center text-lg leading-tight font-medium text-balance md:text-2xl">
						{introCaption ? (
							<p aria-hidden="true" className="invisible col-start-1 row-start-1 min-h-[2lh]">
								{introCaption}
							</p>
						) : null}
						{steps.slice(0, total).map((item) => (
							<p key={item.name} aria-hidden="true" className="invisible col-start-1 row-start-1 min-h-[2lh]">
								{item.caption}
							</p>
						))}
						{/* Quiet while the steps play on their own, so screen readers are not interrupted every few seconds */}
						<p aria-live={isPlaying ? 'off' : 'polite'} className="col-start-1 row-start-1">
							{caption}
						</p>
					</div>

					{/* Decorative: the caption and the text below say everything the map shows */}
					<div aria-hidden="true" className="mt-2 w-full">
						<canvas ref={canvasRef} className="block aspect-video w-full" />
					</div>

					<div className="mt-4 flex w-full flex-col gap-6 border-t border-[hsl(var(--funnel-ink)/0.14)] pt-6 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
						{/* Same as the captions: the tallest step sets the height */}
						<div className="grid max-w-3xl min-w-0">
							{steps.slice(0, total).map((item, index) => (
								<div
									key={item.name}
									aria-hidden={index !== step}
									className={cn('col-start-1 row-start-1 flex flex-col gap-3', index !== step && 'invisible')}
								>
									<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
										<h3 className="text-4xl leading-none font-medium tracking-tight md:text-6xl">{item.name}</h3>
										<p className="text-lg">
											{item.number} {item.label}
										</p>
									</div>
									<p className="text-base text-[hsl(var(--funnel-ink)/0.72)] md:text-lg">
										{item.kind ? <span className="text-[hsl(var(--funnel-accent))]">{item.kind}. </span> : null}
										{item.text}
										{item.sourceHref ? (
											<>
												{' '}
												<a
													href={item.sourceHref}
													target="_blank"
													rel="noopener noreferrer"
													className="text-xs whitespace-nowrap text-[hsl(var(--funnel-ink)/0.55)] underline underline-offset-2 hover:text-[hsl(var(--funnel-ink))]"
												>
													[{labels.source}]
												</a>
											</>
										) : null}
									</p>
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
								<Button variant={isDark ? 'secondary' : 'foreground'} onClick={() => changeStep(0, true)}>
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
				</TabsPrimitive.Content>
			</TabsPrimitive.Root>
		</div>
	);
};
