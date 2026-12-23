import { cva } from 'class-variance-authority';
import NextImage from 'next/image';
import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';
import { Progress } from '../../feedback/progress/progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { BlockWrapper } from '../block-wrapper/block-wrapper';
import { heroDescriptionVariants, HeroShell, heroTitleVariants } from '../hero-shell/hero-shell';

export type MediaHeroImage = {
	src: string;
	alt: string;
	objectPosition?: string;
};

const overlayClasses = {
	soft: 'from-foreground/70 via-foreground/35 to-foreground/15 bg-gradient-to-t',
	strong: 'bg-[linear-gradient(to_top,hsl(var(--foreground))_0%,hsl(var(--foreground)/0.85)_22%,transparent_55%)]',
	none: 'hidden',
};

const contentVariants = cva(
	'text-primary-foreground w-site-width max-w-content z-20 mx-auto mb-8 flex flex-row justify-between gap-8',
	{
		variants: {
			align: {
				bottom: 'items-end md:mb-24',
				center: 'items-end md:mb-0 md:items-center',
			},
			mobileMedia: {
				cover: 'absolute inset-0',
				// Starts on the lower, faded part of the media and grows the frame with its content
				fade: 'relative pt-[60vw] lg:absolute lg:inset-0 lg:pt-0',
			},
		},
	},
);

const mediaVariants = cva('absolute', {
	variants: {
		mobileMedia: {
			cover: 'inset-0',
			fade: 'inset-x-0 top-0 aspect-[4/3] lg:inset-0 lg:aspect-auto',
		},
	},
});

type MediaHeroProps = Omit<WithoutClassName<HTMLAttributes<HTMLElement>>, 'style'> & {
	children: ReactNode;
	// An image, or with `media` a custom background such as a video
	image?: MediaHeroImage | null;
	media?: ReactNode;
	overlay?: keyof typeof overlayClasses;
	align?: 'bottom' | 'center';
	// On small screens: `cover` fills the frame with the media; `fade` shows it on top, fades it into the
	// dark background and places the content below it, so long content stays readable.
	mobileMedia?: 'cover' | 'fade';
	// Above the content, below the floating site header
	top?: ReactNode;
	// Shown next to the content on large screens
	aside?: ReactNode;
	// Shown below the hero on small screens
	mobileAside?: ReactNode;
	controlsStart?: ReactNode;
	controlsEnd?: ReactNode;
	// The media fills the frame without rounding or content, e.g. a video played full size
	expanded?: boolean;
};

export const MediaHero = ({
	children,
	image,
	media,
	overlay = 'soft',
	align = 'bottom',
	mobileMedia = 'cover',
	top,
	aside,
	mobileAside,
	controlsStart,
	controlsEnd,
	expanded = false,
	...props
}: MediaHeroProps) => (
	<HeroShell
		{...props}
		expanded={expanded}
		size={mobileMedia === 'fade' ? 'fade' : 'media'}
		imagePosition={image?.objectPosition}
		below={
			// Stays while the media is expanded: it sits below the frame, and removing it would make the page jump.
			mobileAside ? (
				<div className="lg:hidden">
					<BlockWrapper marginTop="none" marginBottom="none">
						{mobileAside}
					</BlockWrapper>
				</div>
			) : null
		}
	>
		<>
			<div className={mediaVariants({ mobileMedia })}>
				{media ??
					(image ? (
						<NextImage
							src={image.src}
							alt={image.alt}
							fill
							sizes="100vw"
							className={cn('object-cover', image.objectPosition && '[object-position:var(--media-hero-object-position)]')}
							priority
						/>
					) : (
						<div className="bg-primary/20 absolute inset-0" />
					))}

				{mobileMedia === 'fade' ? (
					<>
						{/* Reaches full opacity before the media ends, so its lower edge never shows. */}
						<div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,transparent_55%,hsl(var(--foreground)/0.85)_85%,hsl(var(--foreground))_100%)] lg:hidden" />
						<div className={cn('pointer-events-none absolute inset-0 max-lg:hidden', overlayClasses[overlay])} />
					</>
				) : (
					<div className={cn('pointer-events-none absolute inset-0', overlayClasses[overlay])} />
				)}
			</div>

			{top && !expanded ? (
				<div className="w-site-width max-w-content absolute inset-x-0 top-10 z-30 mx-auto lg:top-[calc(1.25rem+3.5rem+2.5rem)]">
					{top}
				</div>
			) : null}

			{controlsStart || controlsEnd ? (
				// Same width as the content, so the controls line up with the text and the site header.
				<div className="w-site-width max-w-content pointer-events-none absolute inset-x-0 bottom-8 z-30 mx-auto flex items-center justify-between">
					<div className="pointer-events-auto flex items-center gap-2">{controlsStart}</div>
					<div className="pointer-events-auto flex items-center gap-2">{controlsEnd}</div>
				</div>
			) : null}

			{expanded ? null : (
				// Keeps the text clear of the controls at the bottom of small screens.
				<div className={cn(contentVariants({ align, mobileMedia }), controlsStart || controlsEnd ? 'mb-24' : undefined)}>
					<div className="flex min-w-0 flex-1 flex-col gap-10">{children}</div>
					{aside ? <div className="hidden shrink-0 lg:block">{aside}</div> : null}
				</div>
			)}
		</>
	</HeroShell>
);

type MediaHeroIntroProps = {
	title?: ReactNode;
	variant?: 'bold' | 'light';
	// A short line above the title, such as the campaign creator
	kicker?: string;
	eyebrow?: ReactNode;
	titleIcon?: MediaHeroImage;
	description?: string;
	// Lifts the text off busy images
	shadow?: boolean;
	// A wide, soft dark backdrop behind the title and description
	glow?: boolean;
	children?: ReactNode;
};

export const MediaHeroIntro = ({
	title,
	variant = 'bold',
	kicker,
	eyebrow,
	titleIcon,
	description,
	shadow = false,
	glow = false,
	children,
}: MediaHeroIntroProps) => {
	const gap = variant === 'light' ? 'gap-6' : 'gap-4';
	const text = (
		<div className={cn('flex flex-col', variant === 'light' ? 'gap-3' : 'gap-4', glow && 'relative isolate')}>
			{glow ? <div aria-hidden className="absolute -inset-8 -z-10 rounded-full bg-black/30 blur-[100px]" /> : null}
			{title ? (
				<h1 className={heroTitleVariants({ variant })}>
					{title}
					{titleIcon ? (
						<NextImage
							src={titleIcon.src}
							alt={titleIcon.alt}
							width={44}
							height={32}
							className="ml-3 inline-block h-8 w-11 rounded-sm align-baseline md:ml-4"
						/>
					) : null}
				</h1>
			) : null}
			{description ? <p className={heroDescriptionVariants({ variant })}>{description}</p> : null}
		</div>
	);

	return (
		<div className={cn('flex max-w-2xl flex-col', gap, shadow && 'drop-shadow-on-media')}>
			{eyebrow}
			{kicker ? <p className="text-lg">{kicker}</p> : null}
			{title || description ? text : null}
			{children}
		</div>
	);
};

export const MediaHeroChips = ({ children }: { children: ReactNode }) => (
	<div className="flex flex-wrap gap-2">{children}</div>
);

type MediaHeroPillBreakdownRow = {
	label: string;
	value: number;
};

export type MediaHeroPillProps = {
	children: ReactNode;
	// Tooltip listing the parts behind the pill's value; `extraRows` follow a divider and are not part of the value
	breakdown?: {
		rows: MediaHeroPillBreakdownRow[];
		extraRows?: MediaHeroPillBreakdownRow[];
	};
};

const MediaHeroPillBreakdownList = ({ rows }: { rows: MediaHeroPillBreakdownRow[] }) => (
	<dl className="flex flex-col gap-1">
		{rows.map(({ label, value }) => (
			<div key={label} className="flex justify-between gap-6">
				<dt>{label}</dt>
				<dd className="font-medium tabular-nums">{value}</dd>
			</div>
		))}
	</dl>
);

export const MediaHeroPill = ({ children, breakdown }: MediaHeroPillProps) => {
	const pill = (
		<span className="text-primary-foreground border-primary-foreground/50 bg-foreground/40 inline-flex items-center justify-center rounded-full border px-3 py-1 text-xs leading-none font-medium">
			{children}
		</span>
	);
	const extraRows = breakdown?.extraRows ?? [];

	if (!breakdown || (breakdown.rows.length === 0 && extraRows.length === 0)) {
		return pill;
	}

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					className="focus-visible:ring-ring rounded-full focus-visible:ring-2 focus-visible:outline-none"
				>
					{pill}
				</button>
			</TooltipTrigger>
			<TooltipContent sideOffset={8}>
				<div className="flex min-w-40 flex-col gap-2">
					{breakdown.rows.length > 0 ? <MediaHeroPillBreakdownList rows={breakdown.rows} /> : null}
					{breakdown.rows.length > 0 && extraRows.length > 0 ? <hr className="border-background/30" /> : null}
					{extraRows.length > 0 ? <MediaHeroPillBreakdownList rows={extraRows} /> : null}
				</div>
			</TooltipContent>
		</Tooltip>
	);
};

export const MediaHeroStats = ({ children }: { children: ReactNode }) => (
	<div className="grid w-full grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-16">{children}</div>
);

type MediaHeroStatProps = {
	label: string;
	value: string;
	// Shown faded next to the value, e.g. a fundraising goal
	target?: string;
	// Omit when the value has nothing to be measured against, e.g. a campaign without a goal
	progress?: number;
};

export const MediaHeroStat = ({ label, value, target, progress }: MediaHeroStatProps) => (
	<div className="flex min-w-0 flex-1 flex-col gap-3">
		<div className="flex items-end justify-between gap-4">
			<div className="flex min-w-0 flex-col gap-1">
				<p className="text-sm font-medium">{label}</p>
				<p className="text-4xl font-normal md:text-6xl">{value}</p>
			</div>
			{target ? <p className="pb-1 text-xl font-medium opacity-70 lg:opacity-40">{target}</p> : null}
		</div>
		{progress === undefined ? null : <Progress value={progress} variant="onDark" />}
	</div>
);
