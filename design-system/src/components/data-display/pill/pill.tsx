import { cva } from 'class-variance-authority';
import { Building2 } from 'lucide-react';
import Image from 'next/image';
import NextLink from 'next/link';
import { cn } from '../../../cn';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';

type PillMedia =
	// A person: the photo is cropped to the circle, the initials show without one
	| { kind: 'portrait'; src?: string; initials: string }
	// An organization: the logo is fitted inside the circle, a building shows without one
	| { kind: 'logo'; src?: string };

type PillProps = {
	title: string;
	media: PillMedia;
	// Second line, already formatted
	subline?: string;
	// Stays visible when the subline is cut off, e.g. "+4"
	sublineSuffix?: string;
	// Read by screen readers instead of subline and suffix, e.g. "Technology Circle and 4 more circles"
	sublineLabel?: string;
	href?: string;
	// For long titles in a narrow place: the title wraps instead of being cut off, so the pill grows taller
	wrap?: boolean;
};

const pillVariants = cva('bg-card shadow-card inline-flex min-h-11 max-w-full items-center gap-3 p-1.5 pr-6', {
	variants: {
		// A taller pill keeps the corners of one line; a full radius would cut into its text
		wrap: { false: 'rounded-full', true: 'rounded-4xl' },
		link: {
			false: '',
			true: 'hover:shadow-raised focus-visible:ring-ring transition-shadow focus-visible:ring-1 focus-visible:outline-hidden',
		},
	},
});

/** A compact pill with a round image, a title and one line of detail. The title next to it says what the image shows. */
export const Pill = ({ title, media, subline, sublineSuffix, sublineLabel, href, wrap = false }: PillProps) => {
	const content = (
		<>
			<span aria-hidden="true">
				{media.kind === 'portrait' ? (
					<Avatar size="xl">
						{media.src ? <AvatarImage src={media.src} alt="" /> : null}
						<AvatarFallback tone="muted">{media.initials}</AvatarFallback>
					</Avatar>
				) : (
					<span className="border-border bg-background text-muted-foreground flex size-11 shrink-0 items-center justify-center rounded-full border">
						{media.src ? (
							<Image src={media.src} alt="" width={28} height={28} className="size-7 object-contain" />
						) : (
							<Building2 className="size-5" strokeWidth={1.7} />
						)}
					</span>
				)}
			</span>
			<span className="flex min-w-0 flex-col">
				<span className={cn('text-foreground text-base leading-5.5 font-medium', wrap ? 'break-words' : 'truncate')}>
					{title}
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

	if (!href) {
		return <div className={pillVariants({ wrap, link: false })}>{content}</div>;
	}

	return (
		<NextLink href={href} className={pillVariants({ wrap, link: true })}>
			{content}
		</NextLink>
	);
};
