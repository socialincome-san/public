import { cva } from 'class-variance-authority';
import Link from 'next/link';
import { type ReactNode } from 'react';

export type TabNavigationLink = {
	href: string;
	label: string;
	active: boolean;
	// Before the label, e.g. a CountryFlag
	icon?: ReactNode;
};

export type TabNavigationProps = {
	links: TabNavigationLink[];
	// `segmented` looks like `Tabs`, for switching between sibling pages. `chips` are outlined and wrap around the
	// center, for picking one of many, e.g. a country
	variant?: 'pills' | 'segmented' | 'chips';
	// Names the navigation for screen readers when a page has several
	label?: string;
};

const navVariants = cva('', {
	variants: {
		variant: {
			pills: 'mb-9 flex gap-x-6 gap-y-2 overflow-x-auto md:flex-wrap md:overflow-x-visible',
			segmented:
				'bg-muted inline-grid h-10 max-w-full auto-cols-fr grid-flow-col items-center overflow-x-auto rounded-full p-[3px]',
			chips: 'flex flex-wrap justify-center gap-2',
		},
	},
});

const tabVariants = cva('flex items-center text-center text-sm font-medium transition-colors', {
	variants: {
		variant: {
			pills: 'rounded-full px-2.5 py-2 whitespace-nowrap',
			segmented:
				'text-foreground focus-visible:ring-ring/50 h-full justify-center rounded-full px-4 whitespace-nowrap focus-visible:ring-[3px] focus-visible:outline-none',
			chips:
				'focus-visible:ring-ring/50 gap-2 rounded-full border px-3.5 py-1.5 whitespace-nowrap focus-visible:ring-[3px] focus-visible:outline-none',
		},
		active: {
			true: '',
			false: '',
		},
	},
	compoundVariants: [
		// scheme-dark lets an icon colored with light-dark() adapt to the dark fill
		{ variant: 'pills', active: true, className: 'bg-primary text-primary-foreground scheme-dark' },
		{ variant: 'pills', active: false, className: 'hover:bg-accent' },
		{ variant: 'segmented', active: true, className: 'bg-background shadow-xs' },
		{ variant: 'segmented', active: false, className: 'hover:bg-background/60' },
		{ variant: 'chips', active: true, className: 'border-primary bg-primary text-primary-foreground scheme-dark' },
		{
			variant: 'chips',
			active: false,
			className: 'border-border bg-card text-foreground hover:border-foreground/30 hover:bg-accent',
		},
	],
});

export const TabNavigation = ({ links, variant = 'pills', label }: TabNavigationProps) => (
	<nav aria-label={label} className={navVariants({ variant })}>
		{links.map(({ href, label: linkLabel, active, icon }) => (
			<Link
				key={href}
				href={href}
				aria-current={active ? 'page' : undefined}
				scroll={variant === 'segmented' ? false : undefined}
				className={tabVariants({ variant, active })}
			>
				{icon}
				{linkLabel}
			</Link>
		))}
	</nav>
);
