import { type ReactNode } from 'react';
import { Progress } from '../../feedback/progress/progress';

type PreferenceItem = {
	id: string;
	title: string;
	description?: string;
	// e.g. "Subscribed" or "2 out of 4 emails received"
	status?: string;
	// 0 to 100, shown as a bar under the status
	progress?: number;
	// e.g. a button that changes the setting
	action?: ReactNode;
};

type PreferenceListProps = {
	items: PreferenceItem[];
};

export const PreferenceList = ({ items }: PreferenceListProps) => (
	<ul className="divide-border flex flex-col divide-y">
		{items.map((item) => (
			<li
				key={item.id}
				className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_12rem_10rem] sm:items-center sm:gap-6"
			>
				<div className="flex min-w-0 flex-col gap-0.5">
					<p className="text-foreground text-base font-semibold">{item.title}</p>
					{item.description ? <p className="text-muted-foreground text-sm">{item.description}</p> : null}
				</div>
				<div className="flex flex-col gap-1.5">
					{item.status ? <p className="text-foreground text-sm">{item.status}</p> : null}
					{item.progress === undefined ? null : <Progress value={item.progress} size="sm" />}
				</div>
				{item.action ? <div className="sm:justify-self-end">{item.action}</div> : null}
			</li>
		))}
	</ul>
);
