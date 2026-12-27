import { type ReactNode } from 'react';

const markerClasses = {
	1: 'bg-[hsl(var(--chart-2))]',
	2: 'bg-[hsl(var(--chart-1))]',
	3: 'bg-[hsl(var(--chart-5))]',
	4: 'bg-[hsl(var(--chart-3))]',
	5: 'bg-[hsl(var(--chart-4))]',
};

export type StatListMarker = keyof typeof markerClasses;

type StatListProps = {
	children: ReactNode;
};

export const StatList = ({ children }: StatListProps) => <dl className="divide-border divide-y">{children}</dl>;

type StatListRowProps = {
	label: string;
	value: ReactNode;
	// A colour dot that links the row to a chart segment
	marker?: StatListMarker;
};

export const StatListRow = ({ label, value, marker }: StatListRowProps) => (
	<div className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0">
		<dt className="flex min-w-0 items-baseline gap-2 text-sm">
			{marker ? <span className={`size-2 shrink-0 rounded-xs ${markerClasses[marker]}`} aria-hidden /> : null}
			{label}
		</dt>
		<dd className="shrink-0 font-bold tabular-nums">{value}</dd>
	</div>
);
