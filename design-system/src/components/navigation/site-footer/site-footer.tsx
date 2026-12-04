import NextImage from 'next/image';
import NextLink from 'next/link';
import { type ComponentProps, type ComponentType, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';
import { AnimatedLogo } from '../../brand/animated-logo/animated-logo';
import { SocialIncomeLogo } from '../../brand/logo/logo';
import { ContactIcon, PaperPlaneIcon } from '../../icons/custom-icons/custom-icons';
import {
	AppStoreIcon,
	FacebookIcon,
	GithubIcon,
	GooglePlayIcon,
	InstagramIcon,
	LinkedinIcon,
	StripeIcon,
	YoutubeIcon,
} from '../../icons/social-icons/social-icons';

const footerIcons = {
	instagram: InstagramIcon,
	linkedin: LinkedinIcon,
	facebook: FacebookIcon,
	github: GithubIcon,
	newsletter: PaperPlaneIcon,
	contact: ContactIcon,
	googleplay: GooglePlayIcon,
	appstore: AppStoreIcon,
	youtube: YoutubeIcon,
	stripe: StripeIcon,
} satisfies Record<string, ComponentType>;

export type SiteFooterIcon = keyof typeof footerIcons;

export type SiteFooterLink = {
	id: string;
	label?: string;
	href: string;
	newTab?: boolean;
	icon?: SiteFooterIcon;
};

export type SiteFooterGroup = {
	id: string;
	label: string;
	links: SiteFooterLink[];
};

export type SiteFooterSupportedBy = {
	label: string;
	logoSrc: string;
	logoAlt?: string | null;
	link?: {
		href: string;
		target?: string;
		ariaLabel: string;
	};
};

type SiteFooterProps = {
	groups: SiteFooterGroup[];
	copyright?: string;
	supportedBy?: SiteFooterSupportedBy;
	/** Shown next to the copyright, e.g. a `SiteFooterButton` to reopen the cookie settings. */
	legal?: ReactNode;
	/** Light logo animation that plays once when the footer scrolls into view; the static logo otherwise. */
	logoAnimationSrc?: string;
	/** Sits on the right on large screens and reaches above the footer's top edge, e.g. a donation form. */
	aside?: ReactNode;
};

export const SiteFooterButton = (props: WithoutClassName<ComponentProps<'button'>>) => (
	<button
		type="button"
		className="text-primary-foreground/60 hover:text-primary-foreground focus-visible:ring-ring rounded-sm text-xs font-medium underline underline-offset-4 transition-colors focus-visible:ring-1 focus-visible:outline-hidden"
		{...props}
	/>
);

const Legal = ({ copyright, legal }: Pick<SiteFooterProps, 'copyright' | 'legal'>) => (
	<div className="flex flex-wrap items-center gap-x-6 gap-y-2">
		{copyright && <p className="text-primary-foreground/60 text-xs font-medium">{copyright}</p>}
		{legal}
	</div>
);

// `stacked`: the logo sits above the links because an aside takes the right column.
type FooterLayout = 'columns' | 'stacked';

const SupportedBy = ({ label, logoSrc, logoAlt, link, layout }: SiteFooterSupportedBy & { layout: FooterLayout }) => (
	<div
		className={cn(
			'mt-8 flex flex-col gap-2 lg:mt-auto',
			layout === 'columns' && 'lg:col-start-1 lg:row-start-2',
			layout === 'stacked' && 'md:col-span-2 lg:pt-16',
		)}
	>
		<p className="text-primary-foreground/60 text-xs leading-normal font-medium">{label}</p>
		{link ? (
			<NextLink
				href={link.href}
				target={link.target}
				rel={link.target === '_blank' ? 'noopener noreferrer' : undefined}
				className="w-fit"
				aria-label={link.ariaLabel}
			>
				<NextImage src={logoSrc} alt="" width={120} height={22} />
			</NextLink>
		) : (
			<NextImage src={logoSrc} alt={logoAlt ?? label} width={120} height={22} />
		)}
	</div>
);

const LinkGroups = ({ groups, layout }: { groups: SiteFooterGroup[]; layout: FooterLayout }) => (
	<div
		className={cn(
			'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4',
			layout === 'stacked' && 'mt-12 md:col-span-2 lg:grid-cols-2 2xl:grid-cols-[repeat(4,max-content)] 2xl:justify-between',
		)}
	>
		{groups.map((group) => (
			<div key={group.id}>
				<h2 className="text-primary-foreground text-lg font-bold">{group.label}</h2>
				<ul className="mt-4 space-y-3">
					{group.links.map((link) => {
						const Icon = link.icon ? footerIcons[link.icon] : null;

						return (
							<li key={link.id}>
								<NextLink
									href={link.href}
									target={link.newTab ? '_blank' : '_self'}
									rel={link.newTab ? 'noopener noreferrer' : undefined}
									className="text-primary-foreground/60 hover:text-primary-foreground flex items-center gap-3 font-medium wrap-anywhere transition-colors"
								>
									{Icon && (
										<span className="text-input">
											<Icon />
										</span>
									)}
									{link.label}
								</NextLink>
							</li>
						);
					})}
				</ul>
			</div>
		))}
	</div>
);

const footerBoxClass =
	'bg-primary text-primary-foreground max-w-content mx-auto w-full rounded-t-3xl px-4 pt-10 pb-8 sm:px-16 sm:pt-14 lg:mb-10 lg:rounded-3xl';

export const SiteFooter = ({ groups, copyright, supportedBy, legal, logoAnimationSrc, aside }: SiteFooterProps) => {
	const logo = logoAnimationSrc ? <AnimatedLogo src={logoAnimationSrc} /> : <SocialIncomeLogo width={222} height={22} />;
	const hasLegal = copyright !== undefined || legal !== undefined;

	if (aside) {
		return (
			<div
				className={cn(
					footerBoxClass,
					'mt-16 flex flex-col gap-10 max-lg:rounded-none md:mt-28 md:grid md:grid-cols-[1fr_384px] md:gap-x-8 md:gap-y-0 lg:mt-24 lg:flex lg:flex-row lg:items-start lg:gap-16 2xl:gap-24',
				)}
			>
				{/* On tablets the logo sits left of the aside, so the aside need not span the full width. */}
				<div className="-mt-20 sm:-mt-28 md:col-start-2 md:row-start-1 md:-mt-44 lg:order-2 lg:-mt-28 lg:w-[400px] lg:shrink-0">
					{aside}
				</div>
				<div className="flex min-w-0 flex-1 flex-col self-stretch md:contents lg:flex">
					<div className="flex md:col-start-1 md:row-start-1">{logo}</div>
					<LinkGroups groups={groups} layout="stacked" />
					{supportedBy && <SupportedBy {...supportedBy} layout="stacked" />}
					{hasLegal && (
						<div className="mt-16 md:col-span-2">
							<Legal copyright={copyright} legal={legal} />
						</div>
					)}
				</div>
			</div>
		);
	}

	return (
		<div className={cn(footerBoxClass, 'grid grid-cols-1 gap-4 lg:grid-cols-[334px_auto] lg:grid-rows-[auto_1fr]')}>
			<div className="order-1 lg:col-start-1 lg:row-start-1">{logo}</div>
			<div className="order-2 mt-8 flex flex-col lg:contents">
				<div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-16">
					<LinkGroups groups={groups} layout="columns" />
					{hasLegal && (
						<div className="mt-16 max-lg:hidden">
							<Legal copyright={copyright} legal={legal} />
						</div>
					)}
				</div>
				{supportedBy && <SupportedBy {...supportedBy} layout="columns" />}
				{hasLegal && (
					<div className="mt-16 lg:hidden">
						<Legal copyright={copyright} legal={legal} />
					</div>
				)}
			</div>
		</div>
	);
};
