import { cva } from 'class-variance-authority';
import { ArrowRight, ChevronRight, ExternalLink } from 'lucide-react';
import NextImage from 'next/image';
import NextLink from 'next/link';
import { AvatarStack, type AvatarStackPerson } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import { Card } from '../card/card';

const imageVariants = cva('', {
	variants: {
		fit: {
			cover: 'object-cover',
			// Keeps illustrations whole, with room around them
			contain: 'object-contain p-6',
		},
		zoomOnHover: {
			true: 'transition-transform duration-300 motion-safe:group-hover:scale-105 motion-reduce:transition-none',
		},
	},
});

const bodyVariants = cva('flex flex-1 gap-4 p-6', {
	variants: {
		// A title alone lines up with the arrow; longer text starts at the top with the arrow at the bottom
		hasText: {
			true: 'items-end',
			false: 'items-center',
		},
	},
});

const textVariants = cva('flex min-w-0 flex-1 flex-col gap-2', {
	variants: {
		// Details sit at the bottom, level with the details of the other cards in the row
		align: {
			center: '',
			top: 'self-start',
			stretch: 'self-stretch',
		},
	},
});

type LinkCardProps = {
	title: string;
	href: string;
	description?: string;
	// Below the title, e.g. who the link is for
	badge?: string;
	// Short facts below the text, e.g. a duration and a deadline
	details?: string[];
	// Decorative: the title already says where the link goes
	imageSrc?: string;
	imageFit?: 'cover' | 'contain';
	// Opens the link in a new tab
	external?: boolean;
	// Compact is a row with a thumbnail, for lists of links. It shows no badge and always crops its image
	size?: 'default' | 'compact';
	// Compact only: faces in front of the description, e.g. the authors of an article. The card is the only link
	people?: Omit<AvatarStackPerson, 'href'>[];
};

export const LinkCard = ({
	title,
	href,
	description,
	badge,
	details = [],
	imageSrc,
	imageFit = 'cover',
	external = false,
	size = 'default',
	people = [],
}: LinkCardProps) => {
	if (size === 'compact') {
		const CompactIcon = external ? ExternalLink : ChevronRight;

		return (
			<NextLink
				href={href}
				target={external ? '_blank' : undefined}
				rel={external ? 'noopener noreferrer' : undefined}
				className="bg-card border-border focus-visible:ring-ring flex h-full items-center gap-4 rounded-2xl border p-4 shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
			>
				{imageSrc ? (
					<NextImage src={imageSrc} alt="" width={128} height={128} className="size-16 shrink-0 rounded-lg object-cover" />
				) : (
					<span className="bg-muted size-16 shrink-0 rounded-lg" />
				)}
				<span className="flex min-w-0 flex-1 flex-col gap-1">
					<span className="text-foreground text-base leading-snug font-semibold">{title}</span>
					{people.length > 0 || description ? (
						<span className="text-muted-foreground flex items-center gap-2 text-sm">
							{people.length > 0 ? (
								// Only name and image are passed on: a face with an `href` would be a link inside the card's link
								<AvatarStack people={people.map(({ name, imageSrc }) => ({ name, imageSrc }))} size="xs" />
							) : null}
							{description ? <span className="min-w-0">{description}</span> : null}
						</span>
					) : null}
				</span>
				<CompactIcon className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
			</NextLink>
		);
	}

	const Icon = external ? ExternalLink : ArrowRight;
	const hasDetails = details.length > 0;
	const hasText = Boolean(description) || hasDetails;

	return (
		<NextLink
			href={href}
			target={external ? '_blank' : undefined}
			rel={external ? 'noopener noreferrer' : undefined}
			className="group focus-visible:ring-ring block h-full rounded-3xl focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
		>
			<Card elevation="flat" padding="none" interactive fullHeight>
				<div className="flex h-full flex-col">
					{imageSrc ? (
						<div className="bg-muted relative aspect-3/2 w-full overflow-hidden">
							<NextImage
								src={imageSrc}
								alt=""
								fill
								sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
								className={imageVariants({ fit: imageFit, zoomOnHover: true })}
							/>
						</div>
					) : null}
					<div className={bodyVariants({ hasText })}>
						<div className={textVariants({ align: hasDetails ? 'stretch' : hasText ? 'top' : 'center' })}>
							<p className="text-foreground group-hover:text-primary text-xl leading-snug font-bold transition-colors">
								{title}
							</p>
							{badge ? (
								<div className="flex">
									<Badge size="lg">{badge}</Badge>
								</div>
							) : null}
							{description ? <p className="text-muted-foreground">{description}</p> : null}
							{hasDetails ? (
								<ul className="text-foreground mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm font-medium">
									{details.map((detail, index) => (
										<li key={`${index}-${detail}`}>{detail}</li>
									))}
								</ul>
							) : null}
						</div>
						<span
							className="border-border text-primary group-hover:bg-primary group-hover:text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors"
							aria-hidden
						>
							<Icon className="size-5 transition-transform motion-safe:group-hover:translate-x-0.5 motion-reduce:transition-none" />
						</span>
					</div>
				</div>
			</Card>
		</NextLink>
	);
};
