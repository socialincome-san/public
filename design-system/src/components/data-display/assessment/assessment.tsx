import { cva } from 'class-variance-authority';
import { CircleCheckBig, CircleX, TriangleAlert } from 'lucide-react';
import { type ReactNode } from 'react';

type AssessmentProps = {
	// Above the title, e.g. a flag
	media?: ReactNode;
	title: string;
	headingLevel?: 2 | 3;
	// Next to the title, e.g. a ScoreGauge
	score?: ReactNode;
	// The AssessmentItems
	children: ReactNode;
	// Below the items, e.g. an AssessmentNote
	footer?: ReactNode;
};

// Everything inside lays itself out by the width of the assessment, not of the viewport, so it also fits a
// narrow column.
export const Assessment = ({ media, title, headingLevel = 2, score, children, footer }: AssessmentProps) => {
	const Heading = headingLevel === 2 ? 'h2' : 'h3';

	return (
		<div className="@container flex flex-col gap-6">
			<div className="flex flex-col gap-6 @xl:flex-row @xl:items-start @xl:justify-between">
				<div className="flex min-w-0 flex-col gap-3">
					{media}
					<Heading className="text-foreground text-2xl leading-tight font-bold text-balance @xl:text-3xl">{title}</Heading>
				</div>
				{score ? <div className="shrink-0 self-center @xl:self-start">{score}</div> : null}
			</div>
			<ul className="divide-border flex flex-col divide-y">{children}</ul>
			{footer ? <div className="border-border border-t pt-5">{footer}</div> : null}
		</div>
	);
};

const iconVariants = cva('mt-0.5 size-6 shrink-0', {
	variants: {
		status: {
			positive: 'text-confirm',
			caution: 'text-warning',
			negative: 'text-destructive',
		},
	},
});

const STATUS_ICONS = {
	positive: CircleCheckBig,
	caution: TriangleAlert,
	negative: CircleX,
};

type AssessmentItemProps = {
	status: keyof typeof STATUS_ICONS;
	// Read by screen readers in place of the icon, such as "Met"
	statusLabel: string;
	title: string;
	// What was found
	children?: ReactNode;
	// At the end of the line, e.g. a link to the source
	action?: ReactNode;
};

export const AssessmentItem = ({ status, statusLabel, title, children, action }: AssessmentItemProps) => {
	const Icon = STATUS_ICONS[status];

	return (
		<li className="flex gap-3 py-4 first:pt-0 last:pb-0">
			<Icon className={iconVariants({ status })} aria-hidden />
			<div className="flex min-w-0 flex-1 flex-col gap-2 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-6">
				<div className="min-w-0">
					<p className="text-foreground font-bold">
						<span className="sr-only">{statusLabel}: </span>
						{title}
					</p>
					{children ? <p className="text-muted-foreground text-sm">{children}</p> : null}
				</div>
				{action ? <div className="shrink-0">{action}</div> : null}
			</div>
		</li>
	);
};

type AssessmentNoteProps = {
	title: string;
	description?: string;
	// Names the options, such as "Start in one of these countries instead"
	optionsLabel?: string;
	// Cards with what to do instead, side by side where the assessment is wide enough
	options?: { id: string; card: ReactNode }[];
};

/** Information that belongs to the assessment but is not one of its items. */
export const AssessmentNote = ({ title, description, optionsLabel, options = [] }: AssessmentNoteProps) => (
	<div className="flex flex-col gap-5">
		<div>
			<p className="text-foreground font-bold">{title}</p>
			{description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
		</div>
		{options.length > 0 ? (
			<div className="flex flex-col gap-3">
				{optionsLabel ? <p className="text-foreground text-sm font-bold">{optionsLabel}</p> : null}
				<ul className="grid gap-4 @lg:grid-cols-2 @2xl:grid-cols-3">
					{options.map(({ id, card }) => (
						<li key={id} className="flex *:w-full">
							{card}
						</li>
					))}
				</ul>
			</div>
		) : null}
	</div>
);
