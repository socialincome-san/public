import { cva } from 'class-variance-authority';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '../../../cn';
import { Badge } from '../badge/badge';

type PartnershipBadgeProps = {
	name: string;
	// Shown on hover and read out after the name, e.g. the full name behind an abbreviation
	title?: string;
	// Without a link the badge is plain text
	href?: string;
	logoSrc?: string;
	// Leave empty when the logo only repeats the name next to it
	logoAlt?: string;
	// A small number after the name, e.g. how many people belong to it
	count?: number;
	// Read out instead of the bare number and shown on hover, e.g. "3 volunteers"
	countLabel?: string;
	// Read out after the name of a linked badge, e.g. "(opens in a new tab)"
	externalLinkLabel?: string;
	// For long names in a narrow place: the badge stays within its container and the name wraps, so it grows taller
	wrap?: boolean;
};

const badgeVariants = cva('border-border bg-muted inline-flex items-center gap-2.5 border pr-4 pl-3 shadow-sm', {
	variants: {
		wrap: {
			false: 'h-12 shrink-0 rounded-full py-0',
			// Same corners as the pill at one line; a full radius would cut into the text of a taller badge
			true: 'min-h-12 max-w-full rounded-3xl py-1.5',
		},
	},
});

export const PartnershipBadge = ({
	name,
	title,
	href,
	logoSrc,
	logoAlt,
	count,
	countLabel,
	externalLinkLabel,
	wrap = false,
}: PartnershipBadgeProps) => {
	const badgeClassName = badgeVariants({ wrap });
	const content = (
		<>
			{logoSrc && (
				<span className="flex size-8 shrink-0 items-center justify-center">
					<Image src={logoSrc} alt={logoAlt?.trim() ?? ''} width={24} height={24} className="size-6 object-contain" />
				</span>
			)}
			<span
				className={cn('text-foreground text-sm leading-5 font-medium', wrap ? 'min-w-0 break-words' : 'whitespace-nowrap')}
			>
				{name}
			</span>
			{count === undefined ? null : (
				<Badge variant="tint" size="sm" title={countLabel}>
					<span aria-hidden={countLabel ? true : undefined}>{count}</span>
					{countLabel ? <span className="sr-only">{countLabel}</span> : null}
				</Badge>
			)}
		</>
	);

	return href ? (
		<Link href={href} target="_blank" rel="noopener noreferrer" title={title} className={badgeClassName}>
			{content}
			{externalLinkLabel ? <span className="sr-only"> {externalLinkLabel}</span> : null}
		</Link>
	) : (
		<div title={title} className={badgeClassName}>
			{content}
		</div>
	);
};
