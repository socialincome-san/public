import { useEffect, useRef, useState, type RefObject } from 'react';
import { easeInOutCubic, followCamera, type CameraMotion } from './selection-funnel-projection';
import { createScene, drawFrame, type Palette, type Scene } from './selection-funnel-renderer';
import { CROSSFADE_MS, DRAW_STEP, INTRO, POOL_GATHER_MS, POOL_STEP, STEP_CAMERAS } from './selection-funnel-steps';

type Animation = {
	// Milliseconds the map has been on screen; everything is timed on it, so it all pauses together
	clock: number;
	camera: CameraMotion;
	previousStep: number;
	stepChangedAt: number;
	introStart: number | null;
	introPending: boolean;
	gather: number;
	drawStart: number;
	drawMs: number;
	drawSeed: number;
	drawVisibility: number;
	// A draw asked for while one is on screen: the picture winds back first, then this seed draws
	nextDrawSeed: number | null;
};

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
		tick: read('--funnel-tick'),
	};
};

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

const moveTowards = (value: number, target: number, amount: number) =>
	value < target ? Math.min(target, value + amount) : Math.max(target, value - amount);

const STILL = { lon: 0, lat: 0, zoom: 0 };

// The dots load on their own; when that fails, as on a dropped connection, it is tried again this often before the
// map stays empty
const DOTS_RETRIES = 3;
const DOTS_RETRY_MS = 3000;

type Options = {
	// Watched to load the dots when it comes close and to run the map only while it is on screen
	rootRef: RefObject<HTMLElement | null>;
	// The map starts on this step; later it follows `showStep`, and this only when the two differ
	step: number;
	reducedMotion: boolean;
	// Under the pool, and under the two circles of the last step
	labels: { pool: string; candidates: string; recipients: string };
};

/**
 * Draws the selection funnel's map on a canvas and animates it from step to step. Everything per frame lives in refs,
 * so the map never re-renders the card; the card only tells it which step to show.
 */
export const useSelectionFunnelMap = ({ rootRef, step, reducedMotion, labels }: Options) => {
	const [scene, setScene] = useState<Scene | null>(null);
	const [isNear, setIsNear] = useState(false);
	// null until the browser has looked
	const [isInView, setIsInView] = useState<boolean | null>(null);
	const [isPageVisible, setIsPageVisible] = useState(true);
	const [loadAttempt, setLoadAttempt] = useState(0);

	const canvasRef = useRef<HTMLCanvasElement>(null);
	const stepRef = useRef(step);
	const reducedMotionRef = useRef(reducedMotion);
	const animationRef = useRef<Animation>({
		clock: 0,
		camera: { camera: STEP_CAMERAS[step], velocity: STILL },
		previousStep: step,
		stepChangedAt: -CROSSFADE_MS,
		introStart: null,
		introPending: step === 0,
		gather: step >= POOL_STEP ? 1 : 0,
		drawStart: 0,
		drawMs: 0,
		drawSeed: newSeed(),
		drawVisibility: step === DRAW_STEP ? 1 : 0,
		nextDrawSeed: null,
	});

	const isRunning = scene !== null && isInView === true && isPageVisible;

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
	}, [rootRef]);

	useEffect(() => {
		if (!isNear) {
			return;
		}
		let cancelled = false;
		let retryTimer: ReturnType<typeof setTimeout> | undefined;
		void import('./selection-funnel-dots.json').then(
			({ default: dots }) => {
				const canvas = canvasRef.current;
				if (!cancelled && canvas) {
					setScene(createScene(dots, getComputedStyle(canvas).fontFamily));
				}
			},
			() => {
				if (!cancelled && loadAttempt < DOTS_RETRIES) {
					retryTimer = setTimeout(() => setLoadAttempt(loadAttempt + 1), DOTS_RETRY_MS);
				}
			},
		);

		return () => {
			cancelled = true;
			clearTimeout(retryTimer);
		};
	}, [isNear, loadAttempt]);

	const showStep = (next: number) => {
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
			animation.drawVisibility = 0;
		} else {
			// Leaving during the intro lays the map flat at once
			animation.introPending = false;
			animation.introStart = null;
		}
		animation.nextDrawSeed = null;
		if (next === DRAW_STEP) {
			animation.drawSeed = newSeed();
			// Coming from further away, the pool forms first
			animation.drawStart = animation.clock + (previous >= POOL_STEP ? 300 : 1500);
		}
		stepRef.current = next;
	};

	// The card moved to a step without `showStep`, as when its list got shorter than the step on the map
	useEffect(() => {
		if (stepRef.current !== step) {
			showStep(step);
		}
	});

	// Picks other people from the same pool, once the recipients of the last draw are back in it
	const redraw = () => {
		animationRef.current.nextDrawSeed = newSeed();
	};

	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext('2d');
		if (!isRunning || !canvas || !context || !scene) {
			return;
		}
		// The map takes its colors from the card
		const palette = readPalette(canvas);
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
				animation.introStart = animation.clock;
			}
			// Reduced motion leaves out the intro, also when it is turned on while the intro plays
			if (reduced) {
				animation.introStart = null;
			}
			const introElapsed = animation.introStart === null ? null : animation.clock - animation.introStart;
			if (introElapsed !== null && introElapsed >= INTRO.spinMs + INTRO.unrollMs) {
				animation.introStart = null;
			}
			const introMs = animation.introStart === null ? null : introElapsed;

			const target = STEP_CAMERAS[currentStep];
			animation.camera =
				reduced || introMs !== null ? { camera: target, velocity: STILL } : followCamera(animation.camera, target, elapsed);
			const amount = (duration: number) => (reduced ? 1 : elapsed / duration);
			animation.gather = moveTowards(animation.gather, currentStep >= POOL_STEP ? 1 : 0, amount(POOL_GATHER_MS));
			const isDrawShown = currentStep === DRAW_STEP && animation.nextDrawSeed === null;
			animation.drawVisibility = moveTowards(animation.drawVisibility, isDrawShown ? 1 : 0, amount(600));
			if (animation.nextDrawSeed !== null && animation.drawVisibility === 0) {
				animation.drawSeed = animation.nextDrawSeed;
				animation.drawStart = animation.clock + 200;
				animation.nextDrawSeed = null;
			}
			if (currentStep === DRAW_STEP) {
				animation.drawMs = reduced ? Number.MAX_SAFE_INTEGER : animation.clock - animation.drawStart;
			}

			drawFrame(context, scene, {
				viewport: { width, height },
				palette,
				camera: animation.camera.camera,
				step: currentStep,
				previousStep: animation.previousStep,
				fade: reduced ? 1 : easeInOutCubic((animation.clock - animation.stepChangedAt) / CROSSFADE_MS),
				introMs,
				gather: animation.gather,
				draw: { ms: animation.drawMs, seed: animation.drawSeed, visibility: animation.drawVisibility },
				labels: { pool: labels.pool, candidates: labels.candidates, recipients: labels.recipients },
			});
			frameId = requestAnimationFrame(tick);
		};
		frameId = requestAnimationFrame(tick);

		return () => cancelAnimationFrame(frameId);
	}, [isRunning, scene, labels.pool, labels.candidates, labels.recipients]);

	return { canvasRef, isInView, isRunning, showStep, redraw };
};
