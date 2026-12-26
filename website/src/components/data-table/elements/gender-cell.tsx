import { CellType } from '@/components/data-table/elements/types';
import { DataTableGenderCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import type { RowData } from '@tanstack/react-table';

export const GenderCell = <TData extends RowData, TValue>({ ctx }: CellType<TData, TValue>) => {
	const gender = ctx.getValue();

	return <DataTableGenderCell gender={typeof gender === 'string' ? gender : null} />;
};
