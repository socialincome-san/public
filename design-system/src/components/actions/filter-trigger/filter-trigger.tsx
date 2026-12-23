import { cva } from 'class-variance-authority';
import { ChevronDown } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

const filterTriggerVariants = cva(
	'border-border text-foreground hover:bg-muted data-[state=open]:bg-muted focus-visible:ring-ring flex w-full min-w-0 items-center justify-between gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-1 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50',
	{
		variants: {
			// Field is the taller trigger below a label, e.g. in a grid of filters
			variant: {
				pill: 'h-10',
				field: 'h-11',
			},
			active: {
				true: '',
				false: 'bg-card',
			},
		},
		compoundVariants: [
			{ variant: 'pill', active: true, className: 'bg-input hover:bg-input' },
			// Among many filters the selected ones must stand out at a glance, so they also get a dark outline
			{ variant: 'field', active: true, className: 'border-foreground bg-muted' },
		],
		defaultVariants: {
			variant: 'pill',
			active: false,
		},
	},
);

type FilterTriggerProps = WithoutClassName<React.ButtonHTMLAttributes<HTMLButtonElement>> & {
	active?: boolean;
	variant?: 'pill' | 'field';
};

const FilterTrigger = React.forwardRef<HTMLButtonElement, FilterTriggerProps>(
	({ active, variant, children, type = 'button', ...props }, ref) => (
		<button ref={ref} type={type} className={cn(filterTriggerVariants({ active, variant }))} {...props}>
			<span className="min-w-0 truncate">{children}</span>
			<ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden />
		</button>
	),
);
FilterTrigger.displayName = 'FilterTrigger';

export { FilterTrigger, filterTriggerVariants };
