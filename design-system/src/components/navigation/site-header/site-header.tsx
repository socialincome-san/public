'use client';

import NextLink from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { SocialIncomeLogo } from '../../brand/logo/logo';

export type SiteMenuLink = {
	id: string;
	label: string;
	href: string;
	newTab?: boolean;
};

type SiteMenuOverview = { label: string; href: string };

export type SiteMenuGroup = {
	id: string;
	label: string;
	links: SiteMenuLink[];
	overview?: SiteMenuOverview;
	// Plain secondary text under the label, such as a key figure; only the desktop menu shows it
	note?: string;
	illustrationSrc?: string;
};

export type SiteMenuFooter = {
	label?: string;
	// A country code shows the country's flag before the label
	links?: (SiteMenuLink & { country?: string })[];
	overview?: SiteMenuOverview;
};

export type SiteMenuEntry =
	| ({ type: 'link' } & SiteMenuLink)
	| {
			type: 'dropdown';
			id: string;
			label: string;
			groups: SiteMenuGroup[];
			footer?: SiteMenuFooter;
	  };

// Compares paths only, so a query, hash or trailing slash still marks the current page
const pathOf = (href: string) => href.split(/[?#]/)[0].replace(/(.)\/$/, '$1');

export const isCurrentHref = (href: string, currentHref?: string) =>
	currentHref !== undefined && pathOf(href) === pathOf(currentHref);

export const entryContainsCurrent = (entry: SiteMenuEntry, currentHref?: string) => {
	if (entry.type === 'link') {
		return isCurrentHref(entry.href, currentHref);
	}
	const hrefs = [
		...entry.groups.flatMap((group) => [group.overview?.href, ...group.links.map((link) => link.href)]),
		...(entry.footer?.links ?? []).map((link) => link.href),
		entry.footer?.overview?.href,
	];

	return hrefs.some((href) => href !== undefined && isCurrentHref(href, currentHref));
};

// The current page and the menu entry leading to it get a thicker line, so they are not told apart by colour alone.
// A row's line covers its divider; inline links get it under the label.
export const currentLineStyles = {
	row: 'text-foreground relative after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-current',
	inline: 'text-foreground relative after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:bg-current',
};

// From lg on the full menu replaces the menu button. The header is 94vw wide and its labels do not shrink, so up to
// 73rem (1168px) it gives up padding instead: `--site-header-squeeze` grows from 0 there to 4px at lg, and the menu
// items, the nav buttons and the gaps between them each take that much off.
const squeeze = 'lg:[--site-header-squeeze:clamp(0px,calc((73rem-100vw)/36),4px)]';

// Long labels (some 1050px of logo, menu and actions, against 970px for short ones) still do not fit below 73rem,
// so there the account control also drops what is marked `data-header-extra`: the login icon or the name next to
// the avatar.
export type SiteMenuLabels = 'short' | 'long';

const withoutExtrasStyles = {
	short: undefined,
	long: 'max-[73rem]:**:data-header-extra:sr-only',
};

// Below lg the header sticks to the top: it slides away while scrolling down and comes back on the first scroll up,
// so the menu and the donate button stay one gesture away.
const SCROLL_THRESHOLD = 8;

const useHiddenWhileScrollingDown = () => {
	const [hidden, setHidden] = useState(false);
	// The header sticks to the viewport, so only this marker tells where its place in the page is
	const placeRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let lastY = window.scrollY;
		// Never hide while the header still covers its own place in the page: that place would show as a gap.
		// Content above the header, such as an announcement, moves it down the page. An observer, so scrolling never
		// waits for a layout read.
		let placeInView = true;
		const observer = new IntersectionObserver(([entry]) => {
			placeInView = entry.isIntersecting;
		});
		if (placeRef.current) {
			observer.observe(placeRef.current);
		}
		const handleScroll = () => {
			const y = window.scrollY;
			if (Math.abs(y - lastY) < SCROLL_THRESHOLD) {
				return;
			}
			setHidden(y > lastY && !placeInView);
			lastY = y;
		};
		window.addEventListener('scroll', handleScroll, { passive: true });

		return () => {
			window.removeEventListener('scroll', handleScroll);
			observer.disconnect();
		};
	}, []);

	return { hidden, placeRef };
};

type SiteHeaderProps = {
	homeHref: string;
	homeLinkLabel: string;
	desktopMenu: ReactNode;
	mobileMenu: ReactNode;
	account: ReactNode;
	localeSwitcher?: ReactNode;
	donateAction?: ReactNode;
	menuLabels?: SiteMenuLabels;
};

export const SiteHeader = ({
	homeHref,
	homeLinkLabel,
	desktopMenu,
	mobileMenu,
	account,
	localeSwitcher,
	donateAction,
	menuLabels = 'long',
}: SiteHeaderProps) => {
	const { hidden: hiddenOnSmallScreens, placeRef } = useHiddenWhileScrollingDown();

	return (
		<>
			{/* As tall as the header, without taking up room */}
			<div ref={placeRef} aria-hidden className="-mb-18 h-18" />
			<nav
				className={cn(
					'peer bg-card max-w-content lg:w-site-width lg:shadow-card sticky inset-x-0 top-0 z-50 mx-auto flex h-18 w-full items-center justify-between px-4 py-2 transition-transform duration-300 ease-in-out motion-reduce:transition-none lg:absolute lg:top-5 lg:h-14 lg:translate-y-0 lg:rounded-full lg:px-2',
					squeeze,
					// A header that holds keyboard focus must stay visible (WCAG 2.4.11)
					hiddenOnSmallScreens && '-translate-y-full focus-within:translate-y-0',
				)}
			>
				<NextLink href={homeHref} className="text-accent-foreground lg:ml-4" aria-label={homeLinkLabel}>
					<SocialIncomeLogo decorative />
				</NextLink>

				<div data-desktop-menu className="hidden lg:block">
					{desktopMenu}
				</div>

				<div className="flex items-center gap-2 lg:gap-[calc(1rem-2*var(--site-header-squeeze))]">
					<div className="hidden items-center gap-1 sm:flex">
						{localeSwitcher}
						<div className={cn('hidden lg:block', withoutExtrasStyles[menuLabels])}>{account}</div>
					</div>
					{donateAction}
					{mobileMenu}
				</div>
			</nav>
			{/* Comes after the nav so it can react to the open desktop menu via peer-has */}
			<div className="bg-foreground/55 pointer-events-none fixed inset-0 z-40 hidden opacity-0 backdrop-blur-[2px] transition-opacity duration-200 peer-has-[[data-desktop-menu]_[data-state=open]]:opacity-100 motion-reduce:transition-none lg:block" />
		</>
	);
};
