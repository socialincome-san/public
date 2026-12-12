import { ArrowUpRight } from 'lucide-react';
import NextLink from 'next/link';
import { cn } from '../../../cn';
import { SdgBadge, sdgTones, type SdgGoal } from '../sdg-badge/sdg-badge';

type SdgCardProps = {
	goal: SdgGoal;
	// The goal's short name, e.g. "No Poverty"
	title: string;
	// e.g. the goal as the United Nations word it
	description?: string;
	href: string;
	// At the bottom, e.g. "3 focus areas · 7 programs"
	meta?: string;
};

/** A linked card for a Sustainable Development Goal: its badge, name and wording, with a disc of its color in the corner. */
export const SdgCard = ({ goal, title, description, href, meta }: SdgCardProps) => (
	<NextLink
		href={href}
		className="group bg-card shadow-card hover:shadow-raised focus-visible:shadow-raised focus-visible:outline-primary relative flex h-full flex-col overflow-hidden rounded-4xl p-6 transition-[translate,box-shadow] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-4 motion-safe:hover:-translate-y-1 motion-safe:focus-visible:-translate-y-1 md:p-7"
	>
		<span
			aria-hidden="true"
			className={cn(
				'ease-glide absolute -right-14 -bottom-14 size-40 rounded-full opacity-10 transition-transform duration-700 motion-safe:group-hover:scale-150 motion-safe:group-focus-visible:scale-150',
				sdgTones[goal].fill,
			)}
		/>
		<span className="relative flex items-start justify-between gap-4">
			<SdgBadge goal={goal} size="lg" />
			<span
				aria-hidden="true"
				className="bg-muted text-primary group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full transition-[translate,background-color,color] duration-350 ease-[cubic-bezier(0.2,0.7,0.3,1)] motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
			>
				<ArrowUpRight className="size-4" />
			</span>
		</span>
		<span className="text-foreground relative mt-6 text-xl leading-tight font-semibold text-balance md:text-2xl">
			{title}
			{/* Commas for screen readers, which read the link as one line */}
			<span className="sr-only">, </span>
		</span>
		{description ? (
			<span className="text-muted-foreground relative mt-2 line-clamp-3 text-sm">
				{description}
				{meta ? <span className="sr-only">, </span> : null}
			</span>
		) : null}
		{meta ? <span className="text-foreground relative mt-auto pt-6 text-sm font-medium">{meta}</span> : null}
	</NextLink>
);
