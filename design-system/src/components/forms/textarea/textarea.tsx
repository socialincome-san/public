import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { type WithoutClassName } from '../../../without-class-name';

const textareaVariants = cva(
	'placeholder:text-muted-foreground text-primary w-full min-w-0 outline-hidden transition-[color,box-shadow] disabled:opacity-50',
	{
		variants: {
			variant: {
				default: [
					// iOS Safari zooms the page into a focused field with text below 16px and stays zoomed
					'border-border bg-background rounded-2xl border px-4 py-3 text-sm shadow-xs pointer-coarse:text-base',
					'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
					'read-only:bg-muted/50 read-only:text-muted-foreground read-only:cursor-default read-only:focus-visible:ring-0',
					'aria-invalid:ring-destructive/20 aria-invalid:border-destructive',
				].join(' '),
				bare: 'bg-transparent p-0 [font:inherit] [text-align:inherit]',
			},
			resize: {
				vertical: 'resize-y',
				none: 'resize-none',
			},
			// Grows with its text from two lines; browsers without field-sizing keep the two lines and scroll
			autoGrow: {
				true: 'field-sizing-content max-h-80 min-h-[calc(2lh+1.5rem+2px)]',
				false: '',
			},
		},
		compoundVariants: [{ variant: 'default', autoGrow: false, className: 'min-h-24' }],
		defaultVariants: {
			variant: 'default',
			autoGrow: false,
		},
	},
);

const Textarea = ({
	variant,
	resize,
	autoGrow,
	rows,
	...props
}: WithoutClassName<React.ComponentProps<'textarea'>> & VariantProps<typeof textareaVariants>) => {
	return (
		<textarea
			data-slot="textarea"
			className={textareaVariants({ variant, resize, autoGrow })}
			rows={rows ?? (autoGrow ? 2 : undefined)}
			{...props}
		/>
	);
};

export { Textarea, textareaVariants };
