import { cva, type VariantProps } from 'class-variance-authority';
import { XIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '../../../cn';
import { Button } from '../../actions/button/button';

const announcementBarVariants = cva('grid w-full items-center text-sm *:col-start-1 *:row-start-1', {
	variants: {
		variant: {
			info: 'bg-primary text-primary-foreground scheme-dark',
			highlight: 'bg-banner-yellow text-foreground',
			urgent: 'bg-destructive text-destructive-foreground scheme-dark',
		},
	},
	defaultVariants: {
		variant: 'info',
	},
});

const actionVariants = cva('shrink-0', {
	variants: {
		actionOnMobile: {
			shown: '',
			hidden: 'hidden sm:block',
		},
	},
});

const messageStyles = '[&_a]:underline [&_a]:underline-offset-4';

type AnnouncementBarProps = VariantProps<typeof announcementBarVariants> & {
	// Accessible name of the bar's landmark region
	label: string;
	// The message: text, bold and links, no headings
	children: ReactNode;
	// Takes the place of the message on phones, where a shorter one fits better
	mobileMessage?: ReactNode;
	action?: ReactNode;
	actionOnMobile?: 'shown' | 'hidden';
	// Shows the close button. Its label names it for screen readers.
	dismiss?: { label: string; onClick: () => void };
	// Bars that can take the place of this one. They are not shown: the bar is as tall as the tallest of them, so the
	// page below does not move when one replaces another.
	alternatives?: ReactNode;
};

export const AnnouncementBar = ({
	label,
	variant,
	children,
	mobileMessage,
	action,
	actionOnMobile = 'shown',
	dismiss,
	alternatives,
}: AnnouncementBarProps) => (
	<section aria-label={label} className={announcementBarVariants({ variant })}>
		{/* `invisible` also keeps them from screen readers and the keyboard */}
		{alternatives ? <div className="invisible grid *:col-start-1 *:row-start-1">{alternatives}</div> : null}
		<div className="w-site-width max-w-content mx-auto flex items-center gap-2 py-2">
			<div className="flex min-w-0 flex-1 flex-col items-start gap-x-4 gap-y-2 sm:flex-row sm:items-center sm:justify-center">
				{/* Phones show two lines at most, so the bar never pushes the page far down. Not without the button: a link
				    at the end of the message is then the only way on and must not be cut off. */}
				{mobileMessage ? (
					<p className={cn(messageStyles, actionOnMobile === 'shown' && 'line-clamp-2', 'sm:hidden')}>{mobileMessage}</p>
				) : null}
				<p
					className={cn(
						messageStyles,
						mobileMessage ? 'hidden sm:block' : actionOnMobile === 'shown' && 'line-clamp-2 sm:line-clamp-none',
					)}
				>
					{children}
				</p>
				{action ? <div className={actionVariants({ actionOnMobile })}>{action}</div> : null}
			</div>
			{dismiss ? (
				<Button variant="ghost" size="icon-sm" aria-label={dismiss.label} onClick={dismiss.onClick}>
					<XIcon aria-hidden />
				</Button>
			) : null}
		</div>
	</section>
);
