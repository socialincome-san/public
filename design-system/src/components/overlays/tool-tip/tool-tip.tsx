'use client';

import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { type WithoutClassName } from '../../../without-class-name';

type TooltipContextValue = {
	open: boolean;
	openRef: React.MutableRefObject<boolean>;
	setOpen: (open: boolean) => void;
};

const TooltipContext = React.createContext<TooltipContextValue | null>(null);

const isCoarsePointer = () => typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches;

const TooltipProvider = ({ delayDuration = 0, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>) => {
	return <TooltipPrimitive.Provider data-slot="tooltip-provider" delayDuration={delayDuration} {...props} />;
};

const Tooltip = ({
	open,
	defaultOpen = false,
	onOpenChange,
	...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) => {
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
	const isControlled = open !== undefined;
	const currentOpen = open ?? uncontrolledOpen;
	const openRef = React.useRef(currentOpen);

	const setOpen = React.useCallback(
		(nextOpen: boolean) => {
			openRef.current = nextOpen;

			if (!isControlled) {
				setUncontrolledOpen(nextOpen);
			}

			onOpenChange?.(nextOpen);
		},
		[isControlled, onOpenChange],
	);

	React.useEffect(() => {
		openRef.current = currentOpen;
	}, [currentOpen]);

	return (
		<TooltipProvider>
			<TooltipContext value={{ open: currentOpen, openRef, setOpen }}>
				<TooltipPrimitive.Root data-slot="tooltip" open={currentOpen} onOpenChange={setOpen} {...props} />
			</TooltipContext>
		</TooltipProvider>
	);
};

const TooltipTrigger = ({
	onClick,
	onPointerDown,
	onPointerCancel,
	hoverOnly = false,
	...props
}: WithoutClassName<React.ComponentProps<typeof TooltipPrimitive.Trigger>> & {
	// For a trigger inside a link or button: a tap goes to that instead of opening the tooltip
	hoverOnly?: boolean;
}) => {
	const tooltip = React.use(TooltipContext);
	// Set per press: touch on a device whose primary pointer is a mouse (e.g. a touchscreen laptop) counts as a tap too
	const tapRef = React.useRef(false);

	return (
		<TooltipPrimitive.Trigger
			data-slot="tooltip-trigger"
			onPointerDown={(event) => {
				onPointerDown?.(event);
				tapRef.current = !hoverOnly && (event.pointerType === 'touch' || isCoarsePointer());

				if (event.defaultPrevented || !tooltip || !tapRef.current) {
					return;
				}

				event.preventDefault();
				tooltip.setOpen(!tooltip.openRef.current);
			}}
			onPointerCancel={(event) => {
				onPointerCancel?.(event);
				tapRef.current = false;
			}}
			onClick={(event) => {
				onClick?.(event);

				// Radix closes the tooltip on click unless it was prevented, which would undo the tap that opened it
				if (!hoverOnly && (tapRef.current || isCoarsePointer())) {
					event.preventDefault();
				}
				tapRef.current = false;
			}}
			{...props}
		/>
	);
};

// z-[110] keeps tooltips above dialogs and the mobile navigation overlay
const tooltipContentVariants = cva(
	'animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-[110] w-fit origin-(--radix-tooltip-content-transform-origin) rounded-md leading-snug text-balance',
	{
		variants: {
			// `light` for tooltips on dark surfaces
			variant: {
				default: 'bg-foreground text-background',
				light: 'bg-background text-foreground shadow-overlay',
			},
			size: {
				default: 'max-w-xs px-3 py-1.5 text-xs',
				lg: 'max-w-[min(36rem,calc(100vw-2rem))] px-4 py-3 text-sm',
			},
		},
		defaultVariants: {
			variant: 'default',
			size: 'default',
		},
	},
);

const tooltipArrowVariants = cva('z-50 size-2.5 translate-y-[calc(-50%-2px)] rotate-45 rounded-xs', {
	variants: {
		variant: {
			default: 'bg-foreground fill-foreground',
			light: 'bg-background fill-background',
		},
	},
	defaultVariants: {
		variant: 'default',
	},
});

const TooltipContent = ({
	variant,
	size,
	sideOffset = 0,
	children,
	...props
}: WithoutClassName<React.ComponentProps<typeof TooltipPrimitive.Content>> &
	VariantProps<typeof tooltipContentVariants>) => {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Content
				data-slot="tooltip-content"
				sideOffset={sideOffset}
				className={tooltipContentVariants({ variant, size })}
				{...props}
			>
				{children}
				<TooltipPrimitive.Arrow className={tooltipArrowVariants({ variant })} />
			</TooltipPrimitive.Content>
		</TooltipPrimitive.Portal>
	);
};

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
