import { type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';

type LeadSectionProps = {
	// A short label next to the text, e.g. "About Aminata"
	label: string;
	// Shown on hover, focus or tap of the label, which then gets a dotted underline, e.g. where an idea comes from
	labelDescription?: ReactNode;
	// The opening, in the normal text color
	children: ReactNode;
	// What follows the opening, set back in a muted color
	rest?: ReactNode;
	// Longer text below the lead, in a smaller size that reads more easily
	body?: ReactNode;
	// Shown below the text, e.g. a row of badges
	footer?: ReactNode;
};

/** A large lead paragraph with a small label beside it, which can explain itself in a tooltip. Links inside the text are underlined. */
export const LeadSection = ({ label, labelDescription, children, rest, body, footer }: LeadSectionProps) => (
	<section className="grid gap-x-10 gap-y-3 md:grid-cols-[11.25rem_minmax(0,1fr)]">
		<p className="text-muted-foreground text-sm md:pt-2.5">
			{labelDescription ? (
				<Tooltip>
					<TooltipTrigger asChild>
						<button
							type="button"
							className="decoration-muted-foreground/60 hover:text-foreground focus-visible:ring-ring cursor-help rounded-xs text-left underline decoration-dotted underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-hidden"
						>
							{label}
						</button>
					</TooltipTrigger>
					<TooltipContent sideOffset={8}>{labelDescription}</TooltipContent>
				</Tooltip>
			) : (
				label
			)}
		</p>
		<div className="space-y-6">
			<p className="text-foreground max-w-[58.75rem] text-2xl leading-snug text-pretty md:text-3xl [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:no-underline">
				{children}
				{rest ? <span className="text-muted-foreground"> {rest}</span> : null}
			</p>
			{body ? (
				<p className="text-foreground max-w-[48rem] text-lg leading-relaxed text-pretty md:text-xl [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:no-underline">
					{body}
				</p>
			) : null}
			{footer}
		</div>
	</section>
);
