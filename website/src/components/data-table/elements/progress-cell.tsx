'use client';

import { CellType } from '@/components/data-table/elements/types';
import { DataTableProgressCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import type { RowData } from '@tanstack/react-table';

const getCount = (row: unknown, key: 'payoutsReceived' | 'payoutsTotal') => {
	if (typeof row !== 'object' || row === null || !(key in row)) {
		return undefined;
	}
	const count: unknown = Reflect.get(row, key);

	return typeof count === 'number' ? count : undefined;
};

// Public recipient rows have only the percentage, without the counts.
export const ProgressCell = <TData extends RowData, TValue>({ ctx }: CellType<TData, TValue>) => {
	const value = ctx.getValue();
	const percent = typeof value === 'number' ? value : 0;
	const payoutsReceived = getCount(ctx.row.original, 'payoutsReceived');
	const payoutsTotal = getCount(ctx.row.original, 'payoutsTotal');

	const urgent = payoutsReceived !== undefined && payoutsTotal !== undefined && payoutsTotal - payoutsReceived <= 4;

	return <DataTableProgressCell percent={percent} received={payoutsReceived} total={payoutsTotal} urgent={urgent} />;
};
