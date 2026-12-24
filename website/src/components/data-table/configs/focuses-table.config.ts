import { makeFocusColumns } from '@/components/data-table/columns/focuses';
import type { DataTableConfig } from '@/components/data-table/table-config.types';
import type { FocusTableViewRow } from '@/modules/focuses/focus.types';

export const focusesTableConfig: DataTableConfig<FocusTableViewRow> = {
	id: 'admin-focuses',
	title: 'Focuses',
	emptyMessage: 'No focuses found',
	searchKeys: ['id', 'name'],
	makeColumns: makeFocusColumns,
	showColumnVisibilitySelector: true,
};
