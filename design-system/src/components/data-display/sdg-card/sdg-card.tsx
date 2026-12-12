import { ArrowUpRight } from 'lucide-react';
import NextLink from 'next/link';
import { SdgBadge, type SdgGoal } from '../sdg-badge/sdg-badge';

type SdgCardProps = {
	goal: SdgGoal;
	// The goal's official icon, shown instead of its number
	imageSrc?: string;
	// The goal's short name, e.g. "No Poverty"
	title: string;
	// e.g. the goal as the United Nations word it
	description?: string;
	href: string;
	// At the bottom, e.g. "3 focus areas · 7 programs"
	meta?: string;
};

/** A linked card for a Sustainable Development Goal: its icon or badge, name and wording. */
export const SdgCard = ({ goal, imageSrc, title, description, href, meta }: SdgCardProps) => (
	<NextLink
		href={href}
		className="group bg-card shadow-card hover:shadow-raised focus-visible:shadow-raised focus-visible:outline-primary flex h-full flex-col rounded-4xl p-6 transition-[translate,box-shadow] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-4 motion-safe:hover:-translate-y-1 motion-safe:focus-visible:-translate-y-1 md:p-7"
	>
		<span className="flex items-start justify-between gap-4">
			<SdgBadge goal={goal} size="xl" image={imageSrc ? { src: imageSrc } : undefined} />
			<span
				aria-hidden="true"
				className="bg-muted text-primary group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full transition-[translate,background-color,color] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
			>
				<ArrowUpRight className="size-4" />
			</span>
		</span>
		<span className="text-foreground mt-6 text-xl leading-tight font-semibold text-balance md:text-2xl">
			{title}
			{/* Commas for screen readers, which read the link as one line */}
			<span className="sr-only">, </span>
		</span>
		{description ? (
			<span className="text-muted-foreground mt-2 line-clamp-3 text-sm">
				{description}
				{meta ? <span className="sr-only">, </span> : null}
			</span>
		) : null}
		{meta ? <span className="text-foreground mt-auto pt-6 text-sm font-medium">{meta}</span> : null}
	</NextLink>
);
