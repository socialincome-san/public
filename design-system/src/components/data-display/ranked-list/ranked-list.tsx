import { ArrowUpRight, ChevronRight } from 'lucide-react';
import NextLink from 'next/link';
import { type ReactNode, type Ref } from 'react';
import { cn } from '../../../cn';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';
import { CountryFlag } from '../country-flag/country-flag';

export type RankedLink = {
	label: string;
	href: string;
	// Before the label, says where the link leads, e.g. a brand icon
	icon?: ReactNode;
	// Opens the link in a new tab
	external?: boolean;
	// When the label alone does not say whose link it is, e.g. "GitHub: mkue"
	ariaLabel?: string;
};

// Gold, silver and bronze. The number on each card says the rank, so the three do not differ by colour alone
const PODIUM_CARDS = ['bg-gold/25', 'bg-muted', 'bg-sand/25'];

const getInitial = (name: string) => name.trim().charAt(0).toUpperCase();

const rankNumberClassName =
	'border-foreground/15 text-muted-foreground grid size-7 shrink-0 place-items-center rounded-full border text-xs';

type RankedNameProps = {
	name: string;
	// A second, quieter name after the first, e.g. the user name of somebody shown with their real name
	secondaryName?: string;
	// A round flag at the corner of the portrait
	country?: { code: string; name: string };
};

type RankedHeadlineProps = RankedNameProps & {
	// Left out where the value stands on its own next to the headline
	value?: string;
	unit?: string;
	layout: 'row' | 'card';
};

// Name and value share a line. With a second name they only do so where there is room: in a narrow space the name
// gets the first line to itself, so it is not cut short, and the second name and the value share the next one
const RankedHeadline = ({ name, secondaryName, country, value, unit, layout }: RankedHeadlineProps) => {
	const isCard = layout === 'card';

	return (
		<span
			className={cn(
				'flex min-w-0 items-baseline gap-x-2',
				secondaryName && (isCard ? 'flex-wrap' : 'flex-wrap @sm:flex-nowrap'),
				// Next to each other the cards are centred: name, second name and value below each other
				isCard &&
					'@xl/podium:max-w-full @xl/podium:flex-col @xl/podium:flex-nowrap @xl/podium:items-center @xl/podium:gap-y-0.5',
			)}
		>
			<span
				className={cn(
					'flex max-w-full min-w-0 items-center gap-1.5',
					!secondaryName && 'flex-1',
					secondaryName && !isCard && 'basis-full @sm:basis-auto',
					// A card below the others with room: the value stands after the name, the second name below both
					secondaryName &&
						isCard &&
						'basis-full @sm/podium:@max-xl/podium:flex-1 @sm/podium:@max-xl/podium:basis-0 @xl/podium:basis-auto',
					isCard && '@xl/podium:flex-none',
				)}
			>
				<span className="text-foreground truncate text-base leading-6 font-medium">{name}</span>
				{country ? <span className="sr-only">{country.name}</span> : null}
			</span>
			{secondaryName ? (
				<span
					className={cn(
						'text-muted-foreground max-w-full min-w-0 truncate text-sm leading-6',
						isCard && '@sm/podium:@max-xl/podium:order-last @sm/podium:@max-xl/podium:basis-full',
					)}
				>
					{secondaryName}
				</span>
			) : null}
			{value === undefined ? null : (
				<span
					className={cn(
						'text-muted-foreground ml-auto shrink-0 text-sm leading-6',
						isCard && '@xl/podium:ml-0 @xl/podium:leading-5',
					)}
				>
					{/* Next to each other the value of a card is one quiet line under the name, not a second headline */}
					<span className={cn('text-foreground text-base font-medium', isCard && '@xl/podium:text-sm')}>{value}</span>
					{unit ? ` ${unit}` : null}
				</span>
			)}
		</span>
	);
};

type RankedPortraitProps = Pick<RankedNameProps, 'name' | 'country'> & {
	imageSrc?: string;
	size: 'xl' | '2xl';
};

// Hidden from screen readers: the name next to it already says who this is, and the country is read out after the name
const RankedPortrait = ({ name, country, imageSrc, size }: RankedPortraitProps) => (
	<span className="relative shrink-0" aria-hidden="true">
		<Avatar size={size}>
			{imageSrc ? <AvatarImage src={imageSrc} alt="" /> : null}
			<AvatarFallback tone="muted">{getInitial(name)}</AvatarFallback>
		</Avatar>
		{country ? (
			// The faint inner line keeps the white of a flag apart from the white around it
			<span className="ring-background after:ring-foreground/10 absolute -right-1 -bottom-1 flex rounded-full ring-2 after:absolute after:inset-0 after:rounded-full after:ring-1 after:ring-inset">
				<CountryFlag country={country.code} size={size === '2xl' ? 'md' : 'sm'} decorative />
			</span>
		) : null}
	</span>
);

// A touch darker under the pointer, like the rows of a document list. Behind the content, so text keeps its colour
const hoverSurfaceClassName = 'isolate before:absolute before:-z-10 before:transition-colors';

type RankedLinksProps = {
	links: RankedLink[];
	// On a tinted card the chips are light, on the plain surface they are tinted
	surface?: 'plain' | 'tinted';
};

const RankedLinks = ({ links, surface = 'plain' }: RankedLinksProps) => (
	<>
		{links.map(({ label, href, icon, external = false, ariaLabel }) => {
			const TrailingIcon = external ? ArrowUpRight : ChevronRight;

			return (
				<NextLink
					key={href}
					href={href}
					target={external ? '_blank' : undefined}
					rel={external ? 'noopener noreferrer' : undefined}
					aria-label={ariaLabel}
					className={cn(
						'text-foreground focus-visible:ring-ring inline-flex items-center gap-1 rounded-full py-1 pr-1.5 pl-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-hidden',
						surface === 'tinted' ? 'bg-background/70 hover:bg-background' : 'bg-muted hover:bg-border',
					)}
				>
					{icon ? (
						<span className="flex shrink-0 [&_svg]:size-3.5" aria-hidden="true">
							{icon}
						</span>
					) : null}
					{label}
					<TrailingIcon className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
				</NextLink>
			);
		})}
	</>
);

type RankedPodiumProps = {
	children: ReactNode;
	ariaLabel?: string;
};

// The first three as cards: next to each other where they fit, e.g. in a dialog, below each other in a narrow sheet
export const RankedPodium = ({ children, ariaLabel }: RankedPodiumProps) => (
	<div className="@container/podium">
		{/* The role, because Safari drops the list semantics of a list without markers */}
		<ol role="list" aria-label={ariaLabel} className="grid list-none grid-cols-1 gap-3 pl-0 @xl/podium:grid-cols-3">
			{children}
		</ol>
	</div>
);

type RankedPodiumCardProps = RankedNameProps & {
	rank: 1 | 2 | 3;
	// Next to the rank, says what it stands for, e.g. "Most active developer"
	label?: string;
	// Already formatted, e.g. "1,204"
	value: string;
	unit?: string;
	imageSrc?: string;
	links?: RankedLink[];
	// Marks the one entry somebody came for
	highlighted?: boolean;
	// `stacked` sets the value apart, a large number above a small unit, in a footer that it shares with the rank and
	// the label. The names then stand next to the portrait, larger than in a row
	valueLayout?: 'inline' | 'stacked';
	ref?: Ref<HTMLLIElement>;
};

export const RankedPodiumCard = ({
	rank,
	label,
	name,
	secondaryName,
	country,
	value,
	unit,
	imageSrc,
	links = [],
	highlighted = false,
	valueLayout = 'inline',
	ref,
}: RankedPodiumCardProps) => {
	const card = PODIUM_CARDS[rank - 1];
	const isStacked = valueLayout === 'stacked';
	// The list already says the position
	const rankNumber = (
		<span className={rankNumberClassName} aria-hidden="true">
			{rank}
		</span>
	);

	return (
		<li
			ref={ref}
			aria-current={highlighted ? 'true' : undefined}
			className={cn(
				'relative flex min-w-0 flex-col gap-4 rounded-3xl p-5',
				// Centred next to each other, less padding at the sides keeps two links on one line
				!isStacked && '@xl/podium:px-3',
				hoverSurfaceClassName,
				'hover:before:bg-foreground/4 before:inset-0 before:rounded-3xl',
				card,
				highlighted && 'ring-primary ring-2',
			)}
		>
			{isStacked ? (
				<>
					{/* In a narrow space the links get the full width below. Next to each other the cards are equally tall and
					    the row of the names takes up the difference, so the links line up even where a name needs two lines */}
					<div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-4 @sm/podium:gap-x-4 @xl/podium:flex-1 @xl/podium:grid-rows-[1fr_auto]">
						<div className="flex @sm/podium:@max-xl/podium:row-span-2">
							<RankedPortrait name={name} country={country} imageSrc={imageSrc} size="2xl" />
						</div>
						{/* The second name follows the name where both fit on a line. A long name wraps instead of being cut */}
						<span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
							<span className="text-foreground line-clamp-2 max-w-full text-lg leading-6 font-medium break-words">
								{name}
							</span>
							{country ? <span className="sr-only">{country.name}</span> : null}
							{secondaryName ? (
								<span className="text-muted-foreground max-w-full min-w-0 truncate text-sm leading-6">{secondaryName}</span>
							) : null}
						</span>
						{links.length > 0 ? (
							<div className="col-span-2 flex flex-wrap gap-2 @sm/podium:@max-xl/podium:col-span-1 @sm/podium:@max-xl/podium:col-start-2">
								<RankedLinks links={links} surface="tinted" />
							</div>
						) : null}
					</div>
					<div className="border-foreground/10 mt-auto flex min-w-0 items-center gap-2.5 border-t pt-4">
						{rankNumber}
						{label ? <span className="text-foreground min-w-0 text-sm leading-5 font-medium">{label}</span> : null}
						<span className="ml-auto flex shrink-0 flex-col items-end">
							<span className="text-foreground text-2xl leading-7 font-medium">{value}</span>
							{unit ? <span className="text-muted-foreground text-xs leading-4">{unit}</span> : null}
						</span>
					</div>
				</>
			) : (
				<>
					<div className="flex min-w-0 items-center gap-2.5">
						{rankNumber}
						{label ? <span className="text-foreground min-w-0 text-sm leading-5 font-medium">{label}</span> : null}
					</div>
					{/* Below each other the cards read like the rows of the list: portrait, then name, value and links. In a
					    narrow space the links get the full width below. Next to each other the cards are centred */}
					<div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 @sm/podium:gap-x-4 @xl/podium:flex @xl/podium:flex-col @xl/podium:gap-4 @xl/podium:text-center">
						<div className="flex @sm/podium:@max-xl/podium:row-span-2">
							<RankedPortrait name={name} country={country} imageSrc={imageSrc} size="2xl" />
						</div>
						<RankedHeadline
							name={name}
							secondaryName={secondaryName}
							country={country}
							value={value}
							unit={unit}
							layout="card"
						/>
						{links.length > 0 ? (
							<div className="col-span-2 flex flex-wrap gap-2 @sm/podium:@max-xl/podium:col-span-1 @sm/podium:@max-xl/podium:col-start-2 @xl/podium:justify-center">
								<RankedLinks links={links} surface="tinted" />
							</div>
						) : null}
					</div>
				</>
			)}
		</li>
	);
};

type RankedListProps = {
	children: ReactNode;
	ariaLabel?: string;
	// The rank of the first row, when a podium holds the ranks before it
	start?: number;
};

export const RankedList = ({ children, ariaLabel, start }: RankedListProps) => (
	// The role, because Safari drops the list semantics of a list without markers
	<ol role="list" start={start} aria-label={ariaLabel} className="flex w-full list-none flex-col pl-0">
		{children}
	</ol>
);

type RankedRowProps = RankedNameProps & {
	// From 1
	rank: number;
	// Already formatted, e.g. "1,204"
	value: string;
	unit?: string;
	imageSrc?: string;
	// Under the name, each with its own label, so it is clear where a click leads
	links?: RankedLink[];
	// Marks the one entry somebody came for. Its frame, like the hover surface, is wider than the row, so the list
	// needs room at its sides
	highlighted?: boolean;
	// `stacked` sets the value apart at the end of the row: a large number above a small unit
	valueLayout?: 'inline' | 'stacked';
	ref?: Ref<HTMLLIElement>;
};

export const RankedRow = ({
	rank,
	name,
	secondaryName,
	country,
	value,
	unit,
	imageSrc,
	links = [],
	highlighted = false,
	valueLayout = 'inline',
	ref,
}: RankedRowProps) => {
	const linkChips = links.length > 0 ? <RankedLinks links={links} surface={highlighted ? 'tinted' : 'plain'} /> : null;

	return (
		<li
			ref={ref}
			aria-current={highlighted ? 'true' : undefined}
			className={cn(
				'relative flex items-center gap-3 py-4',
				hoverSurfaceClassName,
				'before:-inset-x-3 before:inset-y-0 before:rounded-2xl',
				highlighted ? 'before:bg-muted before:ring-primary before:ring-2' : 'hover:before:bg-muted/50',
			)}
		>
			{/* The list already says the position */}
			<span className={rankNumberClassName} aria-hidden="true">
				{rank}
			</span>
			<RankedPortrait name={name} country={country} imageSrc={imageSrc} size="xl" />
			{/* A container, so its content can tell how much room it has */}
			<span className="@container min-w-0 flex-1">
				{valueLayout === 'stacked' ? (
					// In a narrow space the value stands next to the names and the links get the full width below;
					// with room it stands in the middle of the row's height
					<span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
						<RankedHeadline name={name} secondaryName={secondaryName} country={country} layout="row" />
						<span className="flex flex-col items-end @sm:row-span-2">
							<span className="text-foreground text-2xl leading-7 font-medium">{value}</span>
							{unit ? <span className="text-muted-foreground text-xs leading-4">{unit}</span> : null}
						</span>
						{linkChips ? <span className="col-span-2 flex flex-wrap gap-2 @sm:col-span-1">{linkChips}</span> : null}
					</span>
				) : (
					<span className="flex flex-col gap-2">
						<RankedHeadline
							name={name}
							secondaryName={secondaryName}
							country={country}
							value={value}
							unit={unit}
							layout="row"
						/>
						{linkChips ? <span className="flex flex-wrap gap-2">{linkChips}</span> : null}
					</span>
				)}
			</span>
		</li>
	);
};
