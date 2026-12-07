'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import * as React from 'react';

import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

const Select = SelectPrimitive.Root;

const SelectValue = SelectPrimitive.Value;

const selectTriggerVariants = cva(
	'ring-offset-background data-placeholder:text-muted-foreground focus:ring-ring flex w-full items-center justify-between gap-2 rounded-full border px-3 text-sm whitespace-nowrap pointer-coarse:text-base focus:ring-1 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1',
	{
		variants: {
			size: {
				default: 'h-10',
				sm: 'h-8',
			},
			// Subtle sits as a compact pill next to round icon buttons, e.g. in a dialog header
			variant: {
				default: 'border-input bg-transparent shadow-xs',
				subtle: 'border-input/60 bg-background font-medium',
			},
		},
		defaultVariants: {
			size: 'default',
			variant: 'default',
		},
	},
);

const SelectTrigger = React.forwardRef<
	React.ElementRef<typeof SelectPrimitive.Trigger>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>> &
		VariantProps<typeof selectTriggerVariants>
>(({ size, variant, children, ...props }, ref) => (
	<SelectPrimitive.Trigger ref={ref} className={selectTriggerVariants({ size, variant })} {...props}>
		{children}
		<SelectPrimitive.Icon asChild>
			<ChevronDown className="h-4 w-4 opacity-50" />
		</SelectPrimitive.Icon>
	</SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectScrollUpButton = React.forwardRef<
	React.ElementRef<typeof SelectPrimitive.ScrollUpButton>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollUpButton>>
>((props, ref) => (
	<SelectPrimitive.ScrollUpButton ref={ref} className="flex cursor-default items-center justify-center py-1" {...props}>
		<ChevronUp className="h-4 w-4" />
	</SelectPrimitive.ScrollUpButton>
));
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName;

const SelectScrollDownButton = React.forwardRef<
	React.ElementRef<typeof SelectPrimitive.ScrollDownButton>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof SelectPrimitive.ScrollDownButton>>
>((props, ref) => (
	<SelectPrimitive.ScrollDownButton ref={ref} className="flex cursor-default items-center justify-center py-1" {...props}>
		<ChevronDown className="h-4 w-4" />
	</SelectPrimitive.ScrollDownButton>
));
SelectScrollDownButton.displayName = SelectPrimitive.ScrollDownButton.displayName;

// z-[110] keeps select menus above dialogs and popovers
const SelectContent = React.forwardRef<
	React.ElementRef<typeof SelectPrimitive.Content>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>>
>(({ children, position = 'popper', ...props }, ref) => (
	<SelectPrimitive.Portal>
		<SelectPrimitive.Content
			ref={ref}
			className={cn(
				'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative z-[110] max-h-[min(16rem,var(--radix-select-content-available-height))] min-w-32 origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border shadow-md',
				position === 'popper' &&
					'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
			)}
			position={position}
			{...props}
		>
			<SelectScrollUpButton />
			<SelectPrimitive.Viewport
				className={cn(
					'p-1',
					position === 'popper' && 'h-(--radix-select-trigger-height) w-full min-w-(--radix-select-trigger-width)',
				)}
			>
				{children}
			</SelectPrimitive.Viewport>
			<SelectScrollDownButton />
		</SelectPrimitive.Content>
	</SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = React.forwardRef<
	React.ElementRef<typeof SelectPrimitive.Item>,
	WithoutClassName<React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>>
>(({ children, ...props }, ref) => (
	<SelectPrimitive.Item
		ref={ref}
		className="focus:bg-accent focus:text-accent-foreground relative flex w-full cursor-default items-center rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50"
		{...props}
	>
		<span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
			<SelectPrimitive.ItemIndicator>
				<Check className="h-4 w-4" />
			</SelectPrimitive.ItemIndicator>
		</span>
		<SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
	</SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

export { Select, SelectContent, SelectItem, SelectTrigger, selectTriggerVariants, SelectValue };
