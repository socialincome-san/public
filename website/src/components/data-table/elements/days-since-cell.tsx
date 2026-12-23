'use client';

import { getUtcCalendarDaysAgo } from '@/lib/utils/days-ago';
import { now } from '@/lib/utils/now';
import { DataTableTextCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';

type DaysSinceCellProps = {
	date: Date;
};

export const DaysSinceCell = ({ date }: DaysSinceCellProps) => {
	const days = getUtcCalendarDaysAgo(date, now());

	return <DataTableTextCell value={`${days} ${days === 1 ? 'day' : 'days'}`} />;
};
