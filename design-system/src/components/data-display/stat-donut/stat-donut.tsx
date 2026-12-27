import { type ReactNode } from 'react';
import { StatList, type StatListMarker, StatListRow } from '../stat-list/stat-list';

const strokeClasses = {
	1: 'stroke-[hsl(var(--chart-2))]',
	2: 'stroke-[hsl(var(--chart-1))]',
	3: 'stroke-[hsl(var(--chart-5))]',
	4: 'stroke-[hsl(var(--chart-3))]',
	5: 'stroke-[hsl(var(--chart-4))]',
} satisfies Record<StatListMarker, string>;

const markers: StatListMarker[] = [1, 2, 3, 4, 5];

// With this radius the circumference is 100, so dash lengths are percentages
const RADIUS = 15.915;

type StatDonutSegment = {
	label: string;
	// Formatted for display
	value: string;
	// Sets the size of the segment
	amount: number;
};

type StatDonutProps = {
	title: string;
	total: { label: string; value: string };
	// At most five
	segments: StatDonutSegment[];
	// Below the segment list, e.g. further rows or a notice
	children?: ReactNode;
};

export const StatDonut = ({ title, total, segments, children }: StatDonutProps) => {
	const amounts = segments.map(({ amount }) => (Number.isFinite(amount) ? Math.max(0, amount) : 0));
	const sum = amounts.reduce((acc, amount) => acc + amount, 0);
	const percents = amounts.map((amount) => (sum > 0 ? (amount / sum) * 100 : 0));

	return (
		<div className="@container space-y-4">
			<h2 className="text-lg font-bold">{title}</h2>
			<div className="flex flex-col gap-6 @md:flex-row @md:items-center @md:gap-8">
				<div className="relative size-40 shrink-0">
					<svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden>
						<circle cx="20" cy="20" r={RADIUS} fill="none" strokeWidth="6" className="stroke-border" />
						{percents.map((percent, index) =>
							percent > 0 ? (
								<circle
									key={segments[index].label}
									cx="20"
									cy="20"
									r={RADIUS}
									fill="none"
									strokeWidth="6"
									strokeDasharray={`${percent} ${100 - percent}`}
									strokeDashoffset={-percents.slice(0, index).reduce((acc, value) => acc + value, 0)}
									className={strokeClasses[markers[index % markers.length]]}
								/>
							) : null,
						)}
					</svg>
					<div className="absolute inset-0 flex flex-col items-center justify-center text-center">
						<span className="text-muted-foreground text-xs">{total.label}</span>
						<span className="text-lg leading-tight font-bold tabular-nums">{total.value}</span>
					</div>
				</div>
				<div className="min-w-0 flex-1">
					<StatList>
						{segments.map((segment, index) => (
							<StatListRow
								key={segment.label}
								marker={markers[index % markers.length]}
								label={segment.label}
								value={segment.value}
							/>
						))}
					</StatList>
					{children ? <div className="border-border mt-3 space-y-3 border-t-2 pt-3">{children}</div> : null}
				</div>
			</div>
		</div>
	);
};
