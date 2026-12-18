import { type ReactNode } from 'react';

type LeadSectionProps = {
	// A short label next to the text, e.g. "About Aminata"
	label: string;
	// The opening, in the normal text color: inline text or several paragraphs
	children: ReactNode;
	// What follows the opening, set back in a muted color
	rest?: ReactNode;
	// Shown below the text, e.g. a row of badges
	footer?: ReactNode;
};

/** A large lead text with a small label beside it. Links inside the text are underlined. */
export const LeadSection = ({ label, children, rest, footer }: LeadSectionProps) => (
	<section className="grid gap-x-10 gap-y-3 md:grid-cols-[11.25rem_minmax(0,1fr)]">
		<p className="text-muted-foreground text-sm md:pt-2.5">{label}</p>
		<div className="space-y-6">
			<div className="text-foreground max-w-[58.75rem] text-2xl leading-snug text-pretty md:text-3xl [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:no-underline [&>p+p]:mt-4">
				{children}
				{rest ? <span className="text-muted-foreground"> {rest}</span> : null}
			</div>
			{footer}
		</div>
	</section>
);
