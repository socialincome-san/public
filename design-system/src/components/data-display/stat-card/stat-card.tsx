import { cva } from 'class-variance-authority';
import { ArrowUpRight } from 'lucide-react';
import { type ReactNode } from 'react';
import { Card } from '../card/card';

type Surface = 'default' | 'primary';
type Size = 'default' | 'lg';

const bodyVariants = cva('group @container relative isolate flex h-full flex-col', {
	variants: {
		size: {
			default: 'gap-4 p-5 sm:p-6 lg:p-8',
			lg: 'gap-5 p-6 sm:p-8 lg:p-10',
		},
	},
});

const labelVariants = cva('flex min-w-0 items-center gap-2.5 text-sm font-medium', {
	variants: {
		surface: {
			default: 'text-muted-foreground',
			primary: 'text-primary-foreground/80',
		},
	},
});

// Hidden in a card too narrow for icon, label and arrow, such as half a phone screen
const iconVariants = cva('hidden size-8 shrink-0 items-center justify-center rounded-full @[8rem]:flex [&>svg]:size-4', {
	variants: {
		surface: {
			default: 'bg-muted text-foreground',
			primary: 'bg-primary-foreground/10 text-primary-foreground',
		},
	},
});

const arrowVariants = cva(
	'size-5 shrink-0 transition-transform duration-300 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5',
	{
		variants: {
			surface: {
				default: 'text-muted-foreground group-hover:text-foreground',
				primary: 'text-primary-foreground/70 group-hover:text-primary-foreground',
			},
		},
	},
);

// Sized by the width of the card, not of the screen: the same card sits in a narrow column or across the page
const valueVariants = cva('animate-rise-in leading-none font-medium tracking-tight motion-reduce:animate-none', {
	variants: {
		surface: {
			default: 'text-foreground',
			primary: 'text-primary-foreground',
		},
		size: {
			default: 'text-4xl @[11rem]:text-5xl @[17rem]:text-6xl',
			lg: 'text-6xl @[18rem]:text-7xl @[34rem]:text-display @[48rem]:text-display-lg',
		},
	},
});

const changeVariants = cva('font-medium', {
	variants: {
		surface: {
			default: 'text-foreground',
			primary: 'text-gold',
		},
	},
});

const changeLabelVariants = cva('', {
	variants: {
		surface: {
			default: 'text-muted-foreground',
			primary: 'text-primary-foreground/80',
		},
	},
});

// A column, so a chart with `flex-1` takes the height that is left when the card is stretched by its row
const chartVariants = cva('flex flex-1 flex-col pt-2', {
	variants: {
		surface: {
			default: 'text-primary',
			primary: 'text-cream',
		},
		size: {
			default: 'min-h-16',
			lg: 'min-h-28',
		},
	},
});

type StatCardProps = {
	label: string;
	/** Already formatted for the visitor's locale */
	value: string;
	/** In front of the label, decorative */
	icon?: ReactNode;
	/** What was added lately, such as "+26", followed by `changeLabel`, such as "in the last 12 months" */
	change?: string;
	changeLabel?: string;
	/** Makes the whole card a link that opens in a new tab, such as the source of the number */
	href?: string;
	surface?: Surface;
	/** `lg` for the one number that leads a group */
	size?: Size;
	/** Below the number, filling the height that is left, such as `TrendBars`. Takes its color from the card */
	children?: ReactNode;
};

export const StatCard = ({
	label,
	value,
	icon,
	change,
	changeLabel,
	href,
	surface = 'default',
	size = 'default',
	children,
}: StatCardProps) => (
	<Card surface={surface} elevation="soft" padding="none" interactive={Boolean(href)} fullHeight>
		<div className={bodyVariants({ size })}>
			{surface === 'primary' ? (
				<div
					aria-hidden
					className="pointer-events-none absolute -top-1/2 -right-1/4 -z-10 aspect-square w-4/5 rounded-full bg-[radial-gradient(closest-side,hsl(var(--gradient-button-from)/0.6),transparent)]"
				/>
			) : null}

			<div className="flex items-center justify-between gap-4">
				<p className={labelVariants({ surface })}>
					{icon ? (
						<span aria-hidden className={iconVariants({ surface })}>
							{icon}
						</span>
					) : null}
					{href ? (
						<a
							href={href}
							target="_blank"
							rel="noopener noreferrer"
							// The link covers the card, also its positioned children such as the chart, so the whole card can be
							// clicked while its name stays the label
							className="after:ring-ring after:absolute after:inset-0 after:z-10 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset"
						>
							{label}
						</a>
					) : (
						<span>{label}</span>
					)}
				</p>
				{href ? <ArrowUpRight aria-hidden className={arrowVariants({ surface })} /> : null}
			</div>

			<div className="flex flex-col gap-3">
				<p className={valueVariants({ surface, size })}>{value}</p>
				{change ? (
					<p className="animate-rise-in flex flex-wrap gap-x-1.5 text-sm [animation-delay:120ms] motion-reduce:animate-none">
						<span className={changeVariants({ surface })}>{change}</span>
						{changeLabel ? <span className={changeLabelVariants({ surface })}>{changeLabel}</span> : null}
					</p>
				) : null}
			</div>

			{children ? <div className={chartVariants({ surface, size })}>{children}</div> : null}
		</div>
	</Card>
);
