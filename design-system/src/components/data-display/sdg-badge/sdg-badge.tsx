import { cva, type VariantProps } from 'class-variance-authority';
import NextLink from 'next/link';
import { cn } from '../../../cn';

export const SDG_GOALS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

export type SdgGoal = (typeof SDG_GOALS)[number];

export const isSdgGoal = (value: number): value is SdgGoal => SDG_GOALS.some((goal) => goal === value);

// The official color of each goal as a fill and as a border, with the text color that reads on the fill at 4.5:1 or more
export const sdgTones: Record<SdgGoal, { fill: string; text: string; border: string }> = {
	1: { fill: 'bg-sdg-1', text: 'text-white', border: 'border-sdg-1' },
	2: { fill: 'bg-sdg-2', text: 'text-sdg-ink', border: 'border-sdg-2' },
	3: { fill: 'bg-sdg-3', text: 'text-sdg-ink', border: 'border-sdg-3' },
	4: { fill: 'bg-sdg-4', text: 'text-white', border: 'border-sdg-4' },
	5: { fill: 'bg-sdg-5', text: 'text-sdg-ink', border: 'border-sdg-5' },
	6: { fill: 'bg-sdg-6', text: 'text-sdg-ink', border: 'border-sdg-6' },
	7: { fill: 'bg-sdg-7', text: 'text-sdg-ink', border: 'border-sdg-7' },
	8: { fill: 'bg-sdg-8', text: 'text-white', border: 'border-sdg-8' },
	9: { fill: 'bg-sdg-9', text: 'text-sdg-ink', border: 'border-sdg-9' },
	10: { fill: 'bg-sdg-10', text: 'text-white', border: 'border-sdg-10' },
	11: { fill: 'bg-sdg-11', text: 'text-sdg-ink', border: 'border-sdg-11' },
	12: { fill: 'bg-sdg-12', text: 'text-sdg-ink', border: 'border-sdg-12' },
	13: { fill: 'bg-sdg-13', text: 'text-white', border: 'border-sdg-13' },
	14: { fill: 'bg-sdg-14', text: 'text-sdg-ink', border: 'border-sdg-14' },
	15: { fill: 'bg-sdg-15', text: 'text-sdg-ink', border: 'border-sdg-15' },
	16: { fill: 'bg-sdg-16', text: 'text-white', border: 'border-sdg-16' },
	17: { fill: 'bg-sdg-17', text: 'text-white', border: 'border-sdg-17' },
};

const badgeVariants = cva('inline-flex shrink-0 items-center justify-center rounded-full leading-none', {
	variants: {
		size: {
			sm: 'size-5 text-xs font-semibold',
			md: 'size-8 text-sm font-semibold',
			lg: 'size-12 text-lg font-bold',
			xl: 'size-16 text-2xl font-bold',
			// As large as its parent, the number scaling with it
			fill: '@container size-full font-bold',
		},
		variant: {
			solid: '',
			outline: 'border-2 bg-transparent',
		},
		interactive: {
			true: 'focus-visible:outline-foreground transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:hover:scale-110',
		},
		current: {
			true: 'ring-foreground ring-offset-background ring-2 ring-offset-2',
		},
	},
	defaultVariants: {
		size: 'md',
		variant: 'solid',
	},
});

type SdgBadgeBaseProps = Pick<VariantProps<typeof badgeVariants>, 'size' | 'variant'> & {
	goal: SdgGoal;
};

type SdgBadgeProps = SdgBadgeBaseProps &
	(
		| {
				// Names the goal for screen readers and as a tooltip, e.g. "Goal 1: No Poverty". Without it the badge is
				// decorative, e.g. next to the goal's name
				label?: string;
				href?: undefined;
				current?: undefined;
		  }
		| {
				label: string;
				href: string;
				// The goal of the page that is open, among a row of linked badges
				current?: boolean;
		  }
	);

/** A Sustainable Development Goal as a round badge with its number, in the goal's official color. */
export const SdgBadge = ({ goal, size, variant = 'solid', label, href, current = false }: SdgBadgeProps) => {
	const className = cn(
		badgeVariants({ size, variant, interactive: Boolean(href), current }),
		variant === 'solid' ? [sdgTones[goal].fill, sdgTones[goal].text] : sdgTones[goal].border,
	);
	const number = size === 'fill' ? <span className="text-[42cqw]">{goal}</span> : goal;

	if (href) {
		return (
			<NextLink href={href} aria-label={label} aria-current={current ? 'page' : undefined} className={className}>
				{number}
			</NextLink>
		);
	}

	return label ? (
		<span role="img" aria-label={label} title={label} className={className}>
			{number}
		</span>
	) : (
		<span aria-hidden="true" className={className}>
			{number}
		</span>
	);
};
