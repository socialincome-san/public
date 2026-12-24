import NextLink from 'next/link';
import { cn } from '../../../cn';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';

type PersonPillImage = {
	src: string;
	alt: string;
};

type PersonPillProps = {
	firstName: string;
	lastName?: string;
	// Second line, already formatted
	subline?: string;
	// Stays visible when the subline is cut off, e.g. "+4"
	sublineSuffix?: string;
	// Read by screen readers instead of subline and suffix, e.g. "Technology Circle and 4 more circles"
	sublineLabel?: string;
	image?: PersonPillImage | null;
	href?: string;
	// Opens the link in a new tab
	external?: boolean;
	// Without an `href`: the pill is a button that opens a dialog
	onClick?: () => void;
	// Off when the same dialog can be opened elsewhere, e.g. for the many pills of a moving row
	inTabOrder?: boolean;
};

const pillClassName = 'bg-card shadow-card inline-flex min-h-11 max-w-full items-center gap-3 rounded-full p-1.5 pr-5';
const interactiveClassName =
	'hover:shadow-raised focus-visible:ring-ring transition-shadow focus-visible:ring-1 focus-visible:outline-hidden';

export const PersonPill = ({
	firstName,
	lastName,
	subline,
	sublineSuffix,
	sublineLabel,
	image,
	href,
	external = false,
	onClick,
	inTabOrder = true,
}: PersonPillProps) => {
	const initials = `${firstName.trim().charAt(0)}${lastName?.trim().charAt(0) ?? ''}`.toUpperCase();
	const content = (
		<>
			{/* The name next to it already says who this is */}
			<span aria-hidden="true">
				<Avatar size="xl">
					{image ? <AvatarImage src={image.src} alt="" /> : null}
					<AvatarFallback tone="muted">{initials}</AvatarFallback>
				</Avatar>
			</span>
			<span className="flex min-w-0 flex-col">
				<span className="text-foreground truncate text-base leading-5.5 font-medium">
					{firstName}
					{lastName ? ` ${lastName}` : null}
				</span>
				{subline ? (
					<span className="text-muted-foreground text-sm leading-4.5">
						{sublineLabel ? <span className="sr-only">{sublineLabel}</span> : null}
						<span className="flex min-w-0 gap-1" aria-hidden={sublineLabel ? true : undefined}>
							<span className="truncate">{subline}</span>
							{sublineSuffix ? <span className="shrink-0">{sublineSuffix}</span> : null}
						</span>
					</span>
				) : null}
			</span>
		</>
	);

	if (!href && onClick) {
		return (
			<button
				type="button"
				onClick={onClick}
				aria-haspopup="dialog"
				tabIndex={inTabOrder ? undefined : -1}
				className={cn(pillClassName, interactiveClassName, 'cursor-pointer text-left')}
			>
				{content}
			</button>
		);
	}

	if (!href) {
		return <div className={pillClassName}>{content}</div>;
	}

	return (
		<NextLink
			href={href}
			target={external ? '_blank' : undefined}
			rel={external ? 'noopener noreferrer' : undefined}
			className={cn(pillClassName, interactiveClassName)}
		>
			{content}
		</NextLink>
	);
};
