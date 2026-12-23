'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import NextLink from 'next/link';
import { type ReactNode, useRef, useState } from 'react';
import { cn } from '../../../cn';
import { useMediaQuery } from '../../../use-media-query';
import { SocialIncomeLogo } from '../../brand/logo/logo';
import { CountryFlag } from '../../data-display/country-flag/country-flag';
import { currentLineStyles, entryContainsCurrent, isCurrentHref, type SiteMenuEntry } from './site-header';

type DropdownEntry = Extract<SiteMenuEntry, { type: 'dropdown' }>;

// The `lg` breakpoint, from where the full menu replaces this one
const FULL_MENU_QUERY = '(width >= 64rem)';

export type SiteMenuMobileLabels = {
	openMenu: string;
	closeMenu: string;
	title: string;
	back: string;
	homeLink: string;
};

// Icons follow one rule: a chevron opens the next menu level, an arrow leads to a page
const rowLinkStyles = {
	item: 'text-muted-foreground justify-between gap-2 font-medium',
	// Like the inline arrow links of the desktop dropdown footer: the arrow follows the label
	secondary: 'text-muted-foreground gap-1.5 text-sm font-bold',
};

const RowLink = ({
	href,
	newTab,
	onClick,
	variant,
	withArrow = true,
	current = false,
	children,
}: {
	href: string;
	newTab?: boolean;
	onClick: () => void;
	variant: keyof typeof rowLinkStyles;
	withArrow?: boolean;
	current?: boolean;
	children: ReactNode;
}) => (
	<NextLink
		href={href}
		target={newTab ? '_blank' : undefined}
		rel={newTab ? 'noopener noreferrer' : undefined}
		aria-current={current ? 'page' : undefined}
		className={cn('flex min-h-11 items-center', rowLinkStyles[variant], current && currentLineStyles.row)}
		onClick={onClick}
	>
		{children}
		{withArrow && <ArrowRight className="size-4 shrink-0" />}
	</NextLink>
);

type SiteMenuMobileProps = {
	entries: SiteMenuEntry[];
	homeHref: string;
	labels: SiteMenuMobileLabels;
	footerControls: ReactNode;
	renderDonateAction?: (closeMenu: () => void) => ReactNode;
	currentHref?: string;
};

export const SiteMenuMobile = ({
	entries,
	homeHref,
	labels,
	footerControls,
	renderDonateAction,
	currentHref,
}: SiteMenuMobileProps) => {
	// The menu opens on the level that lists the current page, so it shows where you are
	const currentDropdown =
		entries.find((entry): entry is DropdownEntry => entry.type === 'dropdown' && entryContainsCurrent(entry, currentHref)) ??
		null;
	const [open, setOpen] = useState(false);
	const [activeDropdown, setActiveDropdown] = useState<DropdownEntry | null>(currentDropdown);

	const handleOpenChange = (nextOpen: boolean) => {
		setOpen(nextOpen);
		if (!nextOpen) {
			setActiveDropdown(currentDropdown);
		}
	};

	const closeMenu = () => handleOpenChange(false);

	// CSS only hides the dialog there: left open, it would keep the focus trapped and the page behind it blocked
	const showsFullMenu = useMediaQuery(FULL_MENU_QUERY, false);
	if (showsFullMenu && open) {
		closeMenu();
	}
	const triggerRef = useRef<HTMLButtonElement>(null);

	return (
		<Dialog.Root open={open} onOpenChange={handleOpenChange}>
			{open ? (
				<Dialog.Close className="lg:mr-4 lg:hidden" aria-label={labels.closeMenu}>
					<X className="size-6" />
				</Dialog.Close>
			) : (
				<Dialog.Trigger ref={triggerRef} className="lg:mr-4 lg:hidden" aria-label={labels.openMenu}>
					<Menu className="size-6" />
				</Dialog.Trigger>
			)}

			<Dialog.Portal>
				{/* Full screen on phones, fading in with a short drop. From tablets on a side panel sliding in over the
				    dimmed page, so the arrows stay close to their labels and the page stays in view. Overlay and panel
				    share one duration, so closing does not cut the panel's slide short. */}
				<Dialog.Overlay
					className={cn(
						'text-foreground bg-background sm:bg-foreground/55 fixed inset-0 z-100 overflow-y-auto sm:backdrop-blur-[2px] lg:hidden',
						'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 duration-200 ease-out motion-reduce:animate-none sm:duration-300',
						'max-sm:data-[state=open]:slide-in-from-top-2 max-sm:data-[state=closed]:slide-out-to-top-2',
					)}
				>
					<Dialog.Content
						onCloseAutoFocus={(event) => {
							// The menu button is hidden then and cannot take the focus back, which would be lost to the page.
							// It goes to the first link of the header around the button instead.
							if (showsFullMenu) {
								event.preventDefault();
								triggerRef.current?.closest('nav')?.querySelector('a')?.focus();
							}
						}}
						className={cn(
							'bg-background sm:shadow-overlay flex min-h-full flex-col sm:ml-auto sm:max-w-md',
							'sm:data-[state=open]:animate-in sm:data-[state=open]:slide-in-from-right sm:data-[state=closed]:animate-out sm:data-[state=closed]:slide-out-to-right duration-300 ease-out motion-reduce:animate-none',
						)}
					>
						<Dialog.Title className="sr-only">{labels.title}</Dialog.Title>
						<div className="border-muted mb-4 flex h-18 shrink-0 items-center justify-between border-b px-4">
							<NextLink href={homeHref} className="text-accent-foreground" aria-label={labels.homeLink} onClick={closeMenu}>
								<SocialIncomeLogo decorative />
							</NextLink>
							<Dialog.Close aria-label={labels.closeMenu}>
								<X className="size-6" />
							</Dialog.Close>
						</div>

						<div className="relative flex-1 overflow-hidden">
							<div
								// The top level only slides out of view; without inert, Tab would still reach its hidden links
								inert={activeDropdown !== null}
								className={cn(
									'absolute inset-0 overflow-y-auto px-4 transition-transform duration-300 ease-in-out',
									activeDropdown ? '-translate-x-full' : 'translate-x-0',
								)}
							>
								<ul>
									{entries.map((entry) => (
										<li key={entry.id}>
											{entry.type === 'link' ? (
												<NextLink
													href={entry.href}
													target={entry.newTab ? '_blank' : undefined}
													rel={entry.newTab ? 'noopener noreferrer' : undefined}
													aria-current={isCurrentHref(entry.href, currentHref) ? 'page' : undefined}
													className={cn(
														'block py-5 text-xl font-medium',
														isCurrentHref(entry.href, currentHref) && currentLineStyles.row,
													)}
													onClick={closeMenu}
												>
													{entry.label}
												</NextLink>
											) : (
												<button
													aria-current={entryContainsCurrent(entry, currentHref) ? 'true' : undefined}
													className={cn(
														'flex w-full items-center justify-between py-5 text-xl font-medium',
														entryContainsCurrent(entry, currentHref) && currentLineStyles.row,
													)}
													onClick={() => setActiveDropdown(entry)}
												>
													{entry.label}
													<ChevronRight className="size-5 shrink-0" />
												</button>
											)}
										</li>
									))}
								</ul>
							</div>

							<div
								className={cn(
									'absolute inset-0 overflow-y-auto px-4 transition-transform duration-300 ease-in-out',
									activeDropdown ? 'translate-x-0' : 'translate-x-full',
								)}
							>
								{activeDropdown && (
									<>
										<button
											className="mb-4 flex items-center gap-1 py-4 text-sm font-medium"
											onClick={() => setActiveDropdown(null)}
										>
											<ChevronLeft className="size-4" />
											{labels.back}
										</button>

										<h2 className="mb-4 text-xl">{activeDropdown.label}</h2>

										{activeDropdown.groups.map((group) => (
											<div key={group.id} className="mb-6">
												<h3 className="flex min-h-11 items-center text-sm font-bold">{group.label}</h3>
												<ul className="divide-foreground/12 border-foreground/12 divide-y border-y">
													{group.links.map((link) => (
														<li key={link.id}>
															<RowLink
																href={link.href}
																newTab={link.newTab}
																onClick={closeMenu}
																variant="item"
																current={isCurrentHref(link.href, currentHref)}
															>
																{link.label}
															</RowLink>
														</li>
													))}
												</ul>
												{/* Like the desktop dropdown: the overview follows the group's links */}
												{group.overview && (
													<div className="mt-2">
														<RowLink
															href={group.overview.href}
															onClick={closeMenu}
															variant="secondary"
															current={isCurrentHref(group.overview.href, currentHref)}
														>
															{group.overview.label}
														</RowLink>
													</div>
												)}
											</div>
										))}

										{/* Secondary information on a full-width surface at the end, like the desktop dropdown footer */}
										{activeDropdown.footer && (
											<div className="bg-secondary -mx-4 mt-12 px-4 py-4">
												{activeDropdown.footer.label && (
													<h3 className="flex min-h-11 items-center text-sm font-bold">{activeDropdown.footer.label}</h3>
												)}
												{activeDropdown.footer.links && activeDropdown.footer.links.length > 0 && (
													<ul>
														{activeDropdown.footer.links.map((link) => (
															<li key={link.id}>
																<RowLink
																	href={link.href}
																	newTab={link.newTab}
																	onClick={closeMenu}
																	variant="secondary"
																	withArrow={false}
																	current={isCurrentHref(link.href, currentHref)}
																>
																	<span className="flex items-center gap-2">
																		{link.country && <CountryFlag country={link.country} size="sm" decorative />}
																		{link.label}
																	</span>
																</RowLink>
															</li>
														))}
													</ul>
												)}
												{activeDropdown.footer.overview && (
													<RowLink
														href={activeDropdown.footer.overview.href}
														onClick={closeMenu}
														variant="secondary"
														current={isCurrentHref(activeDropdown.footer.overview.href, currentHref)}
													>
														{activeDropdown.footer.overview.label}
													</RowLink>
												)}
											</div>
										)}
									</>
								)}
							</div>
						</div>
						{/* The three controls are spread evenly. The bar wraps onto a second row instead of cutting labels off when a
						    language needs more room */}
						<div className="border-muted shadow-dock flex min-h-18 shrink-0 flex-wrap items-center justify-between gap-x-1.5 gap-y-2 border-t px-4 py-3">
							{renderDonateAction?.(closeMenu)}
							<div className="contents">{footerControls}</div>
						</div>
					</Dialog.Content>
				</Dialog.Overlay>
			</Dialog.Portal>
		</Dialog.Root>
	);
};
