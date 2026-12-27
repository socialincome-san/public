'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cva, type VariantProps } from 'class-variance-authority';
import { ArrowLeft, X } from 'lucide-react';
import * as React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul';

import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

const DRAWER_QUERY = '(width < 40rem)';

const subscribeToDrawerQuery = (onChange: () => void) => {
	const query = window.matchMedia(DRAWER_QUERY);
	query.addEventListener('change', onChange);

	return () => query.removeEventListener('change', onChange);
};

const DialogModeContext = React.createContext({ isDrawer: false, dismissible: true, open: false });
// Whether content scrolls beneath the top of the dialog, so its header can show the scroll shadow
const DialogScrolledContext = React.createContext(false);

// Browser bars also change the visible height, but by less than any keyboard
const MIN_KEYBOARD_HEIGHT = 120;

/** Vaul resizes the drawer for the on-screen keyboard and then leaves it at a fixed height; this lets it follow its content again. */
const useDrawerHeightAfterKeyboard = (contentRef: React.RefObject<HTMLElement | null>) => {
	React.useEffect(() => {
		const viewport = window.visualViewport;
		if (!viewport) {
			return;
		}
		let frame = 0;
		const onResize = () => {
			cancelAnimationFrame(frame);
			// After vaul's own listener for the same event, but before the browser paints
			frame = requestAnimationFrame(() => {
				const drawer = contentRef.current?.closest('[data-vaul-drawer]');
				// Times the scale, as pinch zoom shrinks the visible height too
				const isKeyboardOpen = window.innerHeight - viewport.height * viewport.scale > MIN_KEYBOARD_HEIGHT;
				if (drawer instanceof HTMLElement && !isKeyboardOpen) {
					drawer.style.removeProperty('height');
				}
			});
		};
		viewport.addEventListener('resize', onResize);

		return () => {
			cancelAnimationFrame(frame);
			viewport.removeEventListener('resize', onResize);
		};
	}, [contentRef]);
};

type DialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Turn off while work is in flight: no close button, outside click, Escape or swipe. */
	dismissible?: boolean;
	/** Turn off for content with its own drag gestures, which would fight the drawer's swipe to close. */
	drawerOnMobile?: boolean;
	children: React.ReactNode;
};

/** A centered dialog on desktop and a bottom drawer that swipes to close on mobile. */
const Dialog = ({ open, onOpenChange, dismissible = true, drawerOnMobile = true, children }: DialogProps) => {
	const matchesDrawerQuery = React.useSyncExternalStore(
		subscribeToDrawerQuery,
		() => window.matchMedia(DRAWER_QUERY).matches,
		() => null,
	);
	const matchesDrawer = drawerOnMobile ? matchesDrawerQuery : false;
	// Switching primitives while open remounts the content and loses its state, e.g. a form when a phone rotates
	const [openedAsDrawer, setOpenedAsDrawer] = React.useState<boolean | null>(null);
	// Wait for the client value, so a dialog open during hydration does not lock in the server guess
	if (open && openedAsDrawer === null && matchesDrawer !== null) {
		setOpenedAsDrawer(matchesDrawer);
	}
	if (!open && openedAsDrawer !== null) {
		setOpenedAsDrawer(null);
	}
	const isDrawer = openedAsDrawer ?? matchesDrawer ?? false;

	return (
		<DialogModeContext value={{ isDrawer, dismissible, open }}>
			{isDrawer ? (
				<DrawerPrimitive.Root open={open} onOpenChange={onOpenChange} dismissible={dismissible} autoFocus>
					{children}
				</DrawerPrimitive.Root>
			) : (
				<DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
					{children}
				</DialogPrimitive.Root>
			)}
		</DialogModeContext>
	);
};

// z-[110] keeps dialogs above the navigation (including the mobile menu overlay at z-100)
const overlayVariants = cva('fixed inset-0 z-[110]', {
	variants: {
		backdrop: {
			default: 'bg-foreground/80',
			// Hides the page, e.g. for a video that should hold all attention
			opaque: 'bg-foreground',
		},
	},
});

const dialogFrameVariants = cva(
	'text-primary data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-[110] flex max-h-[90dvh] w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] flex-col overflow-y-auto overscroll-contain rounded-3xl duration-200',
	{
		variants: {
			size: {
				sm: 'max-w-md',
				md: 'max-w-2xl',
				lg: 'max-w-4xl',
				xl: 'max-w-7xl',
			},
			height: {
				auto: '',
				fixed: 'h-[min(46rem,90dvh)]',
				full: 'h-[90dvh]',
			},
		},
	},
);

const drawerFrameVariants = cva(
	'text-primary fixed inset-x-0 bottom-0 z-[110] flex max-h-[90dvh] flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)] focus:outline-none',
	{
		variants: {
			height: {
				auto: '',
				fixed: 'h-[90dvh]',
				full: 'h-[90dvh]',
			},
		},
	},
);

const surfaceVariants = cva('', {
	variants: {
		surface: {
			default: 'bg-background border',
			gradient: 'bg-donation-modal-gradient border-0 shadow-lg',
		},
	},
});

// Header, body and footer use --dialog-px to bleed to the edges, and a body at the end --dialog-pb
const paddingVariants = cva('', {
	variants: {
		padding: {
			default: 'gap-4 px-(--dialog-px) pt-6 pb-(--dialog-pb) [--dialog-pb:--spacing(6)] [--dialog-px:--spacing(6)]',
			vertical: 'gap-4 pt-6 pb-(--dialog-pb) [--dialog-pb:--spacing(6)] [--dialog-px:0px]',
			none: 'gap-0 p-0 [--dialog-pb:0px] [--dialog-px:0px]',
		},
	},
});

const roundButtonClassName =
	'border-input/60 bg-background text-foreground hover:bg-muted focus-visible:ring-ring grid size-10 shrink-0 place-items-center rounded-full border transition-colors focus-visible:ring-2 focus-visible:outline-hidden [&_svg]:size-5';

// z-20 keeps it above the header, which is z-10 for its scroll shadow and spans the full width
const closeButtonPositionClassName = 'absolute top-4 right-4 z-20 sm:top-6 sm:right-6';

type DialogContentProps = WithoutClassName<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>> & {
	size?: 'sm' | 'md' | 'lg' | 'xl';
	surface?: 'default' | 'gradient';
	padding?: 'default' | 'vertical' | 'none';
	height?: 'auto' | 'fixed' | 'full';
	backdrop?: 'default' | 'opaque';
	/** For confirmations whose footer already offers a way out. */
	hideCloseButton?: boolean;
	closeLabel?: string;
	/** Shows a back button in a toolbar above the content, for dialogs with steps. */
	onBack?: () => void;
	backLabel?: string;
	/** Centered between the back and close buttons, e.g. a segmented toggle. Also turns on the toolbar. */
	toolbar?: React.ReactNode;
	/** Next to the back button and the close button, shown only in the centered dialog, e.g. a title and a currency select. */
	toolbarStart?: React.ReactNode;
	toolbarEnd?: React.ReactNode;
};

const DialogContent = React.forwardRef<React.ElementRef<typeof DialogPrimitive.Content>, DialogContentProps>(
	(
		{
			children,
			size = 'sm',
			surface = 'default',
			padding = 'default',
			height = 'auto',
			backdrop = 'default',
			hideCloseButton = false,
			closeLabel = 'Close',
			onBack,
			backLabel = 'Back',
			toolbar,
			toolbarStart,
			toolbarEnd,
			onInteractOutside,
			onEscapeKeyDown,
			onOpenAutoFocus,
			...props
		},
		ref,
	) => {
		const { isDrawer, dismissible, open } = React.use(DialogModeContext);
		const drawerContentRef = React.useRef<HTMLDivElement>(null);
		useDrawerHeightAfterKeyboard(drawerContentRef);
		// Captured from any scrolling element inside, as content such as a wizard may scroll in its own container
		const [isScrolled, setIsScrolled] = React.useState(false);
		// The element whose scrolling set the shadow, so that it can always clear it again
		const scrolledElementRef = React.useRef<HTMLElement | null>(null);
		// The content stays mounted while it animates out, so reopening would otherwise start with the shadow
		if (!open && isScrolled) {
			setIsScrolled(false);
		}
		const trackScroll = (event: React.UIEvent<HTMLDivElement>) => {
			if (!(event.target instanceof HTMLElement)) {
				return;
			}
			const { scrollTop, scrollHeight, clientHeight, scrollWidth, clientWidth } = event.target;
			// Not from elements that only scroll sideways, such as a tab list: their scrollTop is always 0. A body whose
			// content got shorter does count, even if it is still too wide: this event is what clears the shadow
			const scrollsOnlySideways = scrollWidth > clientWidth && scrollHeight <= clientHeight;
			if (!scrollsOnlySideways || event.target === scrolledElementRef.current) {
				scrolledElementRef.current = scrollTop > 0 ? event.target : null;
				setIsScrolled(scrollTop > 0);
			}
		};
		const showClose = dismissible && !hideCloseButton;
		const sideSlots = isDrawer ? null : { start: toolbarStart, end: toolbarEnd };
		const hasToolbar =
			onBack !== undefined || toolbar !== undefined || sideSlots?.start !== undefined || sideSlots?.end !== undefined;
		const close = (
			<DialogPrimitive.Close className={roundButtonClassName}>
				<X aria-hidden />
				<span className="sr-only">{closeLabel}</span>
			</DialogPrimitive.Close>
		);
		const closeButton = showClose && !hasToolbar && (
			<div data-slot="dialog-close" className={closeButtonPositionClassName}>
				{close}
			</div>
		);
		const toolbarRow = hasToolbar && (
			// Once content scrolls beneath: a strip of the surface as bottom padding, then a soft shadow, without moving the content
			<div
				data-scrolled={isScrolled}
				className="after:from-foreground/10 before:bg-background relative z-10 -mx-(--dialog-px) grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-4 before:pointer-events-none before:absolute before:inset-x-0 before:top-full before:h-3 before:opacity-0 before:transition-opacity after:pointer-events-none after:absolute after:inset-x-0 after:top-[calc(100%+--spacing(3))] after:h-3 after:bg-linear-to-b after:to-transparent after:opacity-0 after:transition-opacity data-[scrolled=true]:before:opacity-100 data-[scrolled=true]:after:opacity-100 sm:px-6 sm:pt-6"
			>
				<div className="flex min-w-0 items-center gap-4">
					{onBack ? (
						<button type="button" onClick={onBack} className={roundButtonClassName} data-testid="dialog-back">
							<ArrowLeft aria-hidden />
							<span className="sr-only">{backLabel}</span>
						</button>
					) : null}
					{sideSlots?.start}
				</div>
				<div className="flex min-w-0 justify-center">{toolbar}</div>
				<div className="flex min-w-0 items-center justify-end gap-3">
					{sideSlots?.end}
					{showClose ? close : null}
				</div>
			</div>
		);

		if (isDrawer) {
			return (
				<DrawerPrimitive.Portal>
					<DrawerPrimitive.Overlay className={overlayVariants({ backdrop })} />
					<DrawerPrimitive.Content
						ref={ref}
						className={cn(drawerFrameVariants({ height }), surfaceVariants({ surface }))}
						onInteractOutside={onInteractOutside}
						onEscapeKeyDown={onEscapeKeyDown}
						onScrollCapture={trackScroll}
						onOpenAutoFocus={(event) => {
							onOpenAutoFocus?.(event);
							// Focusing the first field would open the keyboard over the drawer, so focus the drawer itself
							if (!event.defaultPrevented && event.currentTarget instanceof HTMLElement) {
								event.preventDefault();
								event.currentTarget.focus();
							}
						}}
						{...props}
					>
						{/* Sits on the overlay above the drawer, so it stays visible on any drawer surface */}
						{dismissible && (
							<div aria-hidden className="absolute -top-5 left-1/2 h-1 w-16 -translate-x-1/2 rounded-full bg-white/90" />
						)}
						{toolbarRow}
						{/* The drawer itself blocks touch scrolling for its swipe gesture, so the content scrolls in here */}
						<div
							ref={drawerContentRef}
							className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain', paddingVariants({ padding }))}
						>
							<DialogScrolledContext value={isScrolled}>{children}</DialogScrolledContext>
						</div>
						{closeButton}
					</DrawerPrimitive.Content>
				</DrawerPrimitive.Portal>
			);
		}

		return (
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay
					className={cn(
						overlayVariants({ backdrop }),
						'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
					)}
				/>
				<DialogPrimitive.Content
					ref={ref}
					className={cn(dialogFrameVariants({ size, height }), surfaceVariants({ surface }), paddingVariants({ padding }))}
					onInteractOutside={(event) => {
						if (!dismissible) {
							event.preventDefault();
						}
						onInteractOutside?.(event);
					}}
					onEscapeKeyDown={(event) => {
						if (!dismissible) {
							event.preventDefault();
						}
						onEscapeKeyDown?.(event);
					}}
					onOpenAutoFocus={onOpenAutoFocus}
					onScrollCapture={trackScroll}
					{...props}
				>
					{toolbarRow}
					<DialogScrolledContext value={isScrolled}>{children}</DialogScrolledContext>
					{closeButton}
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		);
	},
);
DialogContent.displayName = DialogPrimitive.Content.displayName;

type DialogSectionProps = WithoutClassName<React.HTMLAttributes<HTMLDivElement>> & {
	/** Draws a divider between this section and the dialog body. Turn off for compact dialogs such as confirmations. */
	divided?: boolean;
};

type DialogHeaderProps = WithoutClassName<React.HTMLAttributes<HTMLDivElement>> & {
	/** Separates the header from the body: the scroll shadow of the toolbar, once content scrolls beneath. Turn off for compact dialogs such as confirmations. */
	divided?: boolean;
};

const DialogHeader = ({ divided = true, ...props }: DialogHeaderProps) => {
	const isScrolled = React.use(DialogScrolledContext);

	return (
		<div
			data-scrolled={divided && isScrolled}
			className={cn(
				'-mx-(--dialog-px) flex shrink-0 flex-col gap-1.5 px-6 pr-16 text-left',
				divided &&
					'after:from-foreground/10 relative z-10 pb-6 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-linear-to-b after:to-transparent after:opacity-0 after:transition-opacity data-[scrolled=true]:after:opacity-100',
			)}
			{...props}
		/>
	);
};
DialogHeader.displayName = 'DialogHeader';

const DialogBody = (props: WithoutClassName<React.HTMLAttributes<HTMLDivElement>>) => (
	// Focusable, so keyboard users can scroll long text without links or fields.
	// The negative margin takes back the gap to the header, so scrolled content disappears under the header's
	// shadow, not at an invisible edge below it; the padding keeps the content where it was. Without a footer the
	// same goes for the bottom edge, which would otherwise cut through buttons above an empty strip.
	// Relative, so visually hidden text inside scrolls along instead of stretching the dialog around it
	<div
		tabIndex={0}
		className="focus-visible:ring-ring relative -mx-(--dialog-px) -mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-4 last:-mb-(--dialog-pb) last:pb-(--dialog-pb) focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset has-[+[data-slot=dialog-close]]:-mb-(--dialog-pb) has-[+[data-slot=dialog-close]]:pb-(--dialog-pb)"
		{...props}
	/>
);
DialogBody.displayName = 'DialogBody';

const DialogFooter = ({ divided = true, ...props }: DialogSectionProps) => (
	<div
		className={cn(
			'-mx-(--dialog-px) flex shrink-0 flex-col-reverse gap-2 px-6 sm:flex-row sm:justify-end',
			divided && 'border-t pt-6',
		)}
		{...props}
	/>
);
DialogFooter.displayName = 'DialogFooter';

const dialogTitleVariants = cva('text-primary leading-snug font-medium tracking-tight text-balance focus:outline-none', {
	variants: {
		size: {
			sm: 'text-base',
			default: 'text-xl',
			lg: 'text-xl sm:text-2xl',
			xl: 'text-2xl',
		},
		visuallyHidden: {
			true: 'sr-only',
		},
	},
	defaultVariants: {
		size: 'default',
	},
});

const DialogTitle = React.forwardRef<
	React.ElementRef<typeof DialogPrimitive.Title>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>> & VariantProps<typeof dialogTitleVariants>
>(({ size, visuallyHidden, ...props }, ref) => (
	<DialogPrimitive.Title ref={ref} className={dialogTitleVariants({ size, visuallyHidden })} {...props} />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
	React.ElementRef<typeof DialogPrimitive.Description>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>> & { visuallyHidden?: boolean }
>(({ visuallyHidden, ...props }, ref) => (
	<DialogPrimitive.Description
		ref={ref}
		className={cn('text-muted-foreground text-sm', visuallyHidden && 'sr-only')}
		{...props}
	/>
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle };
