'use client';

import * as NavigationMenu from '@radix-ui/react-navigation-menu';
import { ArrowRight, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { type PointerEvent } from 'react';
import { cn } from '../../../cn';
import { CountryFlag } from '../../data-display/country-flag/country-flag';
import {
	currentLineStyles,
	entryContainsCurrent,
	isCurrentHref,
	type SiteMenuEntry,
	type SiteMenuFooter,
	type SiteMenuGroup,
	type SiteMenuLink,
} from './site-header';

// Dropdowns open on click only, so pointer movement must not toggle them
const preventHoverOpen = (event: PointerEvent) => {
	event.preventDefault();
};

// The paddings and the gap between the items give way while the site header is short of room
const itemClassName =
	'hover:bg-muted data-[state=open]:bg-muted flex items-center gap-1.5 rounded-full px-[calc(0.75rem-var(--site-header-squeeze,0px))] py-2 text-sm font-bold whitespace-nowrap transition-colors';

const columnSurfaces = ['bg-card', 'bg-backstage', 'bg-banner-yellow'];

const linkTarget = ({ newTab }: Pick<SiteMenuLink, 'newTab'>) =>
	newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};

const ArrowLink = ({
	label,
	href,
	muted = false,
	currentHref,
}: {
	label: string;
	href: string;
	muted?: boolean;
	currentHref?: string;
}) => (
	<NavigationMenu.Link asChild active={isCurrentHref(href, currentHref)}>
		<NextLink
			href={href}
			className={cn(
				'hover:text-foreground group inline-flex items-center gap-1.5 text-sm font-bold transition-colors',
				muted && 'text-muted-foreground',
				isCurrentHref(href, currentHref) && currentLineStyles.inline,
			)}
		>
			{label}
			<ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
		</NextLink>
	</NavigationMenu.Link>
);

const RowLink = ({ link, currentHref }: { link: SiteMenuLink; currentHref?: string }) => (
	<NavigationMenu.Link asChild active={isCurrentHref(link.href, currentHref)}>
		<NextLink
			href={link.href}
			{...linkTarget(link)}
			className={cn(
				'group flex items-center justify-between gap-2 py-2 text-sm font-bold',
				isCurrentHref(link.href, currentHref) && currentLineStyles.row,
			)}
		>
			{link.label}
			<ArrowRight className="size-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
		</NextLink>
	</NavigationMenu.Link>
);

const GroupColumn = ({ group, surface, currentHref }: { group: SiteMenuGroup; surface?: string; currentHref?: string }) => (
	<section className={cn('flex flex-col gap-4 p-8', surface)}>
		<div className="flex justify-between gap-4">
			<div>
				<h3 className="text-primary text-2xl">{group.label}</h3>
				{/* Not muted: grey falls short of the contrast minimum on the coloured columns */}
				{group.note && <p className="mt-1 text-sm">{group.note}</p>}
			</div>
			{group.illustrationSrc && (
				<Image src={group.illustrationSrc} alt="" width={112} height={112} className="size-28 object-contain" />
			)}
		</div>
		<ul className="divide-foreground/12 border-foreground/12 divide-y border-y">
			{group.links.map((link) => (
				<li key={link.id}>
					<RowLink link={link} currentHref={currentHref} />
				</li>
			))}
		</ul>
		{group.overview && (
			<div className="mt-2">
				<ArrowLink {...group.overview} currentHref={currentHref} />
			</div>
		)}
	</section>
);

const DropdownFooter = ({ footer, currentHref }: { footer: SiteMenuFooter; currentHref?: string }) => (
	<div className="flex items-center gap-3 px-8 py-4">
		{footer.label && <span className="text-sm font-bold">{footer.label}</span>}
		{footer.links && footer.links.length > 0 && (
			<ul className="flex flex-1 items-center gap-6">
				{footer.links.map((link) => (
					<li key={link.id}>
						<NavigationMenu.Link asChild active={isCurrentHref(link.href, currentHref)}>
							<NextLink
								href={link.href}
								{...linkTarget(link)}
								className={cn(
									'text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm font-bold transition-colors',
									isCurrentHref(link.href, currentHref) && currentLineStyles.inline,
								)}
							>
								{link.country && <CountryFlag country={link.country} size="sm" decorative />}
								{link.label}
							</NextLink>
						</NavigationMenu.Link>
					</li>
				))}
			</ul>
		)}
		{footer.overview && <ArrowLink {...footer.overview} muted currentHref={currentHref} />}
	</div>
);

type SiteMenuDesktopProps = {
	entries: SiteMenuEntry[];
	currentHref?: string;
};

export const SiteMenuDesktop = ({ entries, currentHref }: SiteMenuDesktopProps) => (
	<NavigationMenu.Root>
		<NavigationMenu.List className="flex items-center gap-[calc(0.25rem-var(--site-header-squeeze,0px))]">
			{entries.map((entry) =>
				entry.type === 'link' ? (
					<NavigationMenu.Item key={entry.id}>
						<NavigationMenu.Link asChild active={isCurrentHref(entry.href, currentHref)}>
							<NextLink href={entry.href} {...linkTarget(entry)} className={itemClassName}>
								<span className={cn(isCurrentHref(entry.href, currentHref) && currentLineStyles.inline)}>{entry.label}</span>
							</NextLink>
						</NavigationMenu.Link>
					</NavigationMenu.Item>
				) : (
					<NavigationMenu.Item key={entry.id}>
						<NavigationMenu.Trigger
							onPointerMove={preventHoverOpen}
							onPointerLeave={preventHoverOpen}
							aria-current={entryContainsCurrent(entry, currentHref) ? 'true' : undefined}
							className={cn('group', itemClassName)}
						>
							<span className={cn(entryContainsCurrent(entry, currentHref) && currentLineStyles.inline)}>{entry.label}</span>
							<ChevronDown className="size-3.5 transition-transform duration-150 group-data-[state=open]:rotate-180" />
						</NavigationMenu.Trigger>

						<NavigationMenu.Content onPointerEnter={preventHoverOpen} onPointerLeave={preventHoverOpen}>
							{/* The footer is the secondary base showing below the rounded columns */}
							<div
								className={cn(
									'shadow-overlay flex min-h-112 flex-col overflow-hidden rounded-3xl',
									entry.footer && 'bg-secondary',
								)}
							>
								<div
									className={cn(
										'grid flex-1 grid-cols-3 overflow-hidden rounded-3xl',
										entry.footer && 'border-border border-b shadow-xs',
									)}
								>
									{entry.groups.map((group, index) => (
										<GroupColumn
											key={group.id}
											group={group}
											surface={columnSurfaces[index % columnSurfaces.length]}
											currentHref={currentHref}
										/>
									))}
								</div>
								{entry.footer && <DropdownFooter footer={entry.footer} currentHref={currentHref} />}
							</div>
						</NavigationMenu.Content>
					</NavigationMenu.Item>
				),
			)}
		</NavigationMenu.List>
		<NavigationMenu.Viewport
			onPointerEnter={preventHoverOpen}
			onPointerLeave={preventHoverOpen}
			className="data-[state=closed]:animate-fade-out data-[state=open]:animate-enter-from-top absolute inset-x-0 top-[calc(100%+1rem)] z-50 w-full"
		/>
	</NavigationMenu.Root>
);
