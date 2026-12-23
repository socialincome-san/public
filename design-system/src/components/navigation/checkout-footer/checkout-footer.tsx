import { type ReactNode } from 'react';
import { cn } from '../../../cn';

type CheckoutFooterSummary = {
	label: string;
	amount: string;
	// Shown muted after the amount, e.g. "per month"
	suffix?: string;
	testId?: string;
};

export type CheckoutFooterProps = {
	back?: ReactNode;
	primary: ReactNode;
	summary?: CheckoutFooterSummary;
	// dock: a bar pinned to the bottom of a dialog, with the dialog's side padding
	surface?: 'plain' | 'dock';
};

const Amount = ({ amount, suffix }: CheckoutFooterSummary) => (
	<>
		<span className="text-lg leading-none font-medium">{amount}</span>
		{suffix ? <span className="text-muted-foreground shrink-0 text-sm">{suffix}</span> : null}
	</>
);

export const CheckoutFooter = ({ back, primary, summary, surface = 'plain' }: CheckoutFooterProps) => (
	<div
		className={cn(
			'flex flex-col gap-3',
			surface === 'dock' && 'bg-background border-muted shadow-dock border-t px-4 pt-4 pb-6 sm:px-6 sm:pt-6 sm:pb-9 md:px-9',
		)}
	>
		{summary ? (
			<div
				className="flex items-baseline justify-between gap-2 py-3 text-sm lg:hidden"
				data-testid={summary.testId ? `${summary.testId}-mobile` : undefined}
			>
				<span className="text-muted-foreground shrink-0">{summary.label}</span>
				<div className="flex min-w-0 items-baseline gap-1.5">
					<Amount {...summary} />
				</div>
			</div>
		) : null}

		{/* From lg up the primary action keeps one spot and width in every step: the right edge, as wide as a form column. It gives way before the summary when the row is narrower */}
		<div className="flex flex-col-reverse gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
			{back || summary ? (
				<div className="flex flex-col-reverse gap-2 lg:shrink-0 lg:flex-row lg:items-center lg:gap-4">
					{back}
					{summary ? (
						<div
							className="hidden items-baseline gap-1.5 text-sm whitespace-nowrap lg:flex"
							data-testid={summary.testId}
							aria-live="polite"
						>
							<span>{summary.label}</span>
							<Amount {...summary} />
						</div>
					) : null}
				</div>
			) : null}
			<div className="flex w-full flex-col *:w-full lg:ml-auto lg:w-[400px] lg:min-w-0">{primary}</div>
		</div>
	</div>
);
