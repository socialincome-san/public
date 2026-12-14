import { cva, type VariantProps } from 'class-variance-authority';
import NextImage from 'next/image';
import NextLink from 'next/link';
import { cn } from '../../../cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';

export const SDG_GOALS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;

export type SdgGoal = (typeof SDG_GOALS)[number];

export const isSdgGoal = (value: number): value is SdgGoal => SDG_GOALS.some((goal) => goal === value);

// The official color of each goal, with the text color that reads on it at 4.5:1 or more
const sdgTones: Record<SdgGoal, { fill: string; text: string }> = {
	1: { fill: 'bg-sdg-1', text: 'text-background' },
	2: { fill: 'bg-sdg-2', text: 'text-sdg-ink' },
	3: { fill: 'bg-sdg-3', text: 'text-sdg-ink' },
	4: { fill: 'bg-sdg-4', text: 'text-background' },
	5: { fill: 'bg-sdg-5', text: 'text-sdg-ink' },
	6: { fill: 'bg-sdg-6', text: 'text-sdg-ink' },
	7: { fill: 'bg-sdg-7', text: 'text-sdg-ink' },
	8: { fill: 'bg-sdg-8', text: 'text-background' },
	9: { fill: 'bg-sdg-9', text: 'text-sdg-ink' },
	10: { fill: 'bg-sdg-10', text: 'text-background' },
	11: { fill: 'bg-sdg-11', text: 'text-sdg-ink' },
	12: { fill: 'bg-sdg-12', text: 'text-sdg-ink' },
	13: { fill: 'bg-sdg-13', text: 'text-background' },
	14: { fill: 'bg-sdg-14', text: 'text-sdg-ink' },
	15: { fill: 'bg-sdg-15', text: 'text-sdg-ink' },
	16: { fill: 'bg-sdg-16', text: 'text-background' },
	17: { fill: 'bg-sdg-17', text: 'text-background' },
};

// Square with rounded corners like the official icons, so goals never look like the circles of Social Income
const badgeVariants = cva(
	'rounded-tile inline-flex shrink-0 items-center justify-center leading-none focus-visible:outline-2 focus-visible:outline-offset-2',
	{
		variants: {
			size: {
				sm: 'size-5 text-xs font-semibold',
				md: 'size-8 text-sm font-semibold',
				lg: 'size-12 text-lg font-bold',
				xl: 'size-16 text-2xl font-bold',
				// As wide as its parent, the number scaling with it
				fill: '@container aspect-square w-full font-bold',
			},
			interactive: {
				true: 'transition-transform duration-200 motion-safe:hover:scale-110',
			},
			// The surface it sits on, for the colors of its focus outline and current ring
			surface: {
				light: 'focus-visible:outline-foreground ring-foreground ring-offset-background',
				dark: 'focus-visible:outline-primary-foreground ring-primary-foreground ring-offset-foreground',
			},
			current: {
				true: 'ring-2 ring-offset-2',
			},
		},
		defaultVariants: {
			size: 'md',
			surface: 'light',
		},
	},
);

type SdgBadgeBaseProps = Pick<VariantProps<typeof badgeVariants>, 'size' | 'surface'> & {
	goal: SdgGoal;
	// The goal's official icon, shown instead of the number. `sizes` as for next/image,
	// needed with the size `fill`
	image?: { src: string; sizes?: string };
	// Shows the label in a tooltip on hover, focus and tap instead of the browser's title, e.g. where the number alone is
	// not enough
	tooltip?: boolean;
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

const IMAGE_SIZES = { sm: '20px', md: '32px', lg: '48px', xl: '64px', fill: '100vw' };

/**
 * A Sustainable Development Goal as a badge with its number in the goal's official color, or as its official icon.
 */
export const SdgBadge = ({
	goal,
	size = 'md',
	surface = 'light',
	image,
	label,
	href,
	current = false,
	tooltip = false,
}: SdgBadgeProps) => {
	const className = cn(
		badgeVariants({ size, surface, interactive: Boolean(href), current }),
		image && 'relative overflow-hidden',
		sdgTones[goal].fill,
		sdgTones[goal].text,
	);
	const content = image ? (
		<NextImage src={image.src} alt="" fill sizes={image.sizes ?? IMAGE_SIZES[size ?? 'md']} className="object-cover" />
	) : size === 'fill' ? (
		<span className="text-[42cqw]">{goal}</span>
	) : (
		goal
	);

	const withTooltip = tooltip && Boolean(label);
	const element = href ? (
		<NextLink href={href} aria-label={label} aria-current={current ? 'page' : undefined} className={className}>
			{content}
		</NextLink>
	) : label ? (
		// Focusable only with a tooltip, so the keyboard can open it
		<span
			role="img"
			aria-label={label}
			title={withTooltip ? undefined : label}
			tabIndex={withTooltip ? 0 : undefined}
			className={className}
		>
			{content}
		</span>
	) : (
		<span aria-hidden="true" className={className}>
			{content}
		</span>
	);

	if (!withTooltip) {
		return element;
	}

	return (
		<Tooltip>
			<TooltipTrigger asChild hoverOnly={Boolean(href)}>
				{element}
			</TooltipTrigger>
			<TooltipContent variant={surface === 'dark' ? 'light' : 'default'}>{label}</TooltipContent>
		</Tooltip>
	);
};
