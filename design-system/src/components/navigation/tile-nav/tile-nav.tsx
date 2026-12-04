'use client';

import { cva } from 'class-variance-authority';
import NextLink from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { AvatarStack, type AvatarStackPerson } from '../../data-display/avatar-stack/avatar-stack';

export type TileNavItem = {
	href: string;
	title: string;
	// Shown from the tablet size up
	description?: string;
	count?: number;
	// Read out instead of the bare number, e.g. "12 articles"
	countLabel?: string;
	people?: AvatarStackPerson[];
	active?: boolean;
};

type TileNavProps = {
	// Names the navigation for assistive technology
	label: string;
	items: TileNavItem[];
};

// Positioned, so the visually hidden count label stays inside the scroll area instead of widening the page
const tileVariants = cva(
	'focus-visible:ring-ring relative flex h-13 items-center gap-2 rounded-full border px-4 whitespace-nowrap transition-shadow focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden motion-reduce:transition-none md:h-full md:min-h-42 md:flex-col md:items-stretch md:gap-1 md:rounded-3xl md:p-5 md:whitespace-normal',
	{
		variants: {
			active: {
				true: 'bg-foreground border-foreground text-background scheme-dark',
				false: 'bg-card border-border text-foreground lg:shadow-card lg:hover:shadow-raised',
			},
		},
	},
);

const secondaryTextClassName = (active: boolean) => (active ? 'opacity-70' : 'text-muted-foreground');

export const TileNav = ({ label, items }: TileNavProps) => {
	const listRef = useRef<HTMLUListElement>(null);
	const [hasMoreToScroll, setHasMoreToScroll] = useState(false);
	const activeHref = items.find((item) => item.active)?.href;

	useEffect(() => {
		const list = listRef.current;
		if (!list) {
			return;
		}
		const update = () => setHasMoreToScroll(list.scrollWidth - list.clientWidth - list.scrollLeft > 1);
		// Also reports the size once when it starts observing
		const observer = new ResizeObserver(update);
		observer.observe(list);
		list.addEventListener('scroll', update, { passive: true });

		return () => {
			observer.disconnect();
			list.removeEventListener('scroll', update);
		};
	}, []);

	useEffect(() => {
		listRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
	}, [activeHref]);

	return (
		<nav aria-label={label}>
			{/* Below the desktop size the row bleeds into the 16px page gutters and scrolls sideways. The vertical
			    padding keeps the focus ring inside the scroll area, which would clip it. */}
			<ul
				ref={listRef}
				className={cn(
					'-mx-4 -my-1 flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 md:gap-3 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0',
					hasMoreToScroll &&
						'[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)] lg:[mask-image:none]',
				)}
			>
				{items.map(({ href, title, description, count, countLabel, people = [], active = false }) => {
					const ring = active ? 'foreground' : 'card';

					return (
						<li key={href} className="shrink-0 snap-start md:w-56 lg:w-auto">
							<NextLink href={href} aria-current={active ? 'page' : undefined} className={tileVariants({ active })}>
								{people.length > 0 ? (
									<span className="md:hidden">
										<AvatarStack people={people} size="xs" ring={ring} showNamesOnHover />
									</span>
								) : null}
								<span className="font-bold md:text-2xl">{title}</span>
								{description ? (
									<span className={cn('hidden text-sm md:block', secondaryTextClassName(active))}>{description}</span>
								) : null}
								<span className="flex items-center md:mt-auto md:justify-between md:pt-4">
									<span className="hidden md:block">
										{people.length > 0 ? <AvatarStack people={people} size="sm" ring={ring} showNamesOnHover /> : null}
									</span>
									{count === undefined ? null : (
										<span className={cn('text-xs md:text-sm', secondaryTextClassName(active))}>
											<span aria-hidden={countLabel ? true : undefined}>{count}</span>
											{countLabel ? <span className="sr-only">{countLabel}</span> : null}
										</span>
									)}
								</span>
							</NextLink>
						</li>
					);
				})}
			</ul>
		</nav>
	);
};
