import { type ReactNode } from 'react';
import { Progress } from '../../feedback/progress/progress';
import { InfoTooltip } from '../../overlays/info-tooltip/info-tooltip';

type StatProgressEnd = {
	label: string;
	value: string;
	info?: ReactNode;
};

type StatProgressProps = {
	title: string;
	start: StatProgressEnd;
	end: StatProgressEnd;
	percent: number;
	// Where the percentage is shown: under the bar, or beside the start value
	percentPosition?: 'below' | 'start';
};

const EndLabel = ({ label, info }: StatProgressEnd) => (
	<div className="flex items-center gap-1">
		<span>{label}</span>
		{info ? (
			<InfoTooltip label={`Show ${label} calculation`} size="sm">
				{info}
			</InfoTooltip>
		) : null}
	</div>
);

export const StatProgress = ({ title, start, end, percent, percentPosition = 'below' }: StatProgressProps) => {
	const safePercent = Number.isFinite(percent) ? Math.max(0, percent) : 0;
	const percentText = `${safePercent.toFixed(1)}%`;

	return (
		<div className="space-y-4">
			<h2 className="text-lg font-bold">{title}</h2>

			<div className="text-muted-foreground flex justify-between text-xs">
				<EndLabel {...start} />
				<EndLabel {...end} />
			</div>

			<div className="flex justify-between text-xl font-bold">
				<span className="flex items-baseline gap-2">
					{start.value}
					{percentPosition === 'start' ? (
						<span className="text-muted-foreground text-sm font-normal">{percentText}</span>
					) : null}
				</span>
				<span>{end.value}</span>
			</div>

			<div className="space-y-1">
				<Progress value={Math.min(100, safePercent)} />
				{percentPosition === 'below' ? (
					<div className="text-muted-foreground flex justify-end text-xs">{percentText}</div>
				) : null}
			</div>
		</div>
	);
};
