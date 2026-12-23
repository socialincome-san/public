import { cva } from 'class-variance-authority';
import { type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../tool-tip/tool-tip';

const triggerVariants = cva(
	'cursor-help rounded-xs underline decoration-dotted underline-offset-4 transition-colors focus-visible:ring-2 focus-visible:outline-hidden',
	{
		variants: {
			surface: {
				default: 'decoration-muted-foreground/60 hover:text-foreground focus-visible:ring-ring',
				dark: 'decoration-primary-foreground/50 hover:text-primary-foreground focus-visible:ring-primary-foreground',
			},
		},
	},
);

type TermTooltipProps = {
	// The term, shown with a dotted underline in the color of the text around it
	children: ReactNode;
	// What the term means, shown on hover, focus or tap
	description: ReactNode;
	// `dark` for a term on a dark surface
	surface?: 'default' | 'dark';
};

/** A term in running text that explains itself in a tooltip. */
export const TermTooltip = ({ children, description, surface = 'default' }: TermTooltipProps) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<button type="button" className={triggerVariants({ surface })}>
				{children}
			</button>
		</TooltipTrigger>
		<TooltipContent variant={surface === 'dark' ? 'light' : 'default'} sideOffset={8}>
			{description}
		</TooltipContent>
	</Tooltip>
);
