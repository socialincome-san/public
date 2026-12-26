'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { type WithoutClassName } from '../../../without-class-name';

const popoverContentVariants = cva(
	// z-[110] keeps popovers above the mobile navigation overlay (z-100)
	'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-[110] origin-(--radix-popover-content-transform-origin) rounded-md border shadow-md outline-hidden',
	{
		variants: {
			variant: {
				default: 'max-h-(--radix-popover-content-available-height) w-72 overflow-y-auto p-4',
				picker: 'pointer-events-auto w-auto min-w-(--radix-popover-trigger-width) overflow-hidden p-0',
			},
		},
		defaultVariants: {
			variant: 'default',
		},
	},
);

const Popover = ({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) => {
	return <PopoverPrimitive.Root data-slot="popover" {...props} />;
};

const PopoverTrigger = ({ ...props }: WithoutClassName<React.ComponentProps<typeof PopoverPrimitive.Trigger>>) => {
	return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
};

type PopoverContentProps = WithoutClassName<
	Omit<React.ComponentProps<typeof PopoverPrimitive.Content>, 'asChild' | 'style'>
> &
	VariantProps<typeof popoverContentVariants> & {
		/** CSS length, for example `min(20rem, 85vw)` */
		maxWidth?: string;
		/** CSS length, for example `60vh` */
		maxHeight?: string;
		/** Open and close animation duration in seconds */
		animationDuration?: number;
		/** Open and close animation delay in seconds */
		animationDelay?: number;
		touchAction?: React.CSSProperties['touchAction'];
	};

const PopoverContent = ({
	variant,
	align = 'center',
	sideOffset = 4,
	maxWidth,
	maxHeight,
	animationDuration,
	animationDelay,
	touchAction,
	children,
	...props
}: PopoverContentProps) => {
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Content
				data-slot="popover-content"
				align={align}
				sideOffset={sideOffset}
				className={popoverContentVariants({ variant })}
				asChild
				{...props}
			>
				<div
					style={{
						maxWidth,
						maxHeight,
						animationDuration: animationDuration === undefined ? undefined : `${animationDuration}s`,
						animationDelay: animationDelay === undefined ? undefined : `${animationDelay}s`,
						touchAction,
					}}
				>
					{children}
				</div>
			</PopoverPrimitive.Content>
		</PopoverPrimitive.Portal>
	);
};

export { Popover, PopoverContent, PopoverTrigger };
