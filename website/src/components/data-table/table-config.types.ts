import { TableQueryState } from '@/components/data-table/query-state';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { RowData, SortingState } from '@tanstack/react-table';
import { type useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export type DataTableTranslator = ReturnType<typeof useTranslations<'website-me'>>;

type TableFilterOption = {
	value: string;
	label: string;
};

export type TableFilterConfig = {
	id: string;
	queryKey: Exclude<keyof TableQueryState, 'page' | 'pageSize' | 'search' | 'sortBy' | 'sortDirection'>;
	label: string;
	placeholder: string;
	value?: string;
	type?: 'select' | 'text';
	options: TableFilterOption[];
	hidden?: boolean;
};

export type DataTableConfig<Row extends RowData> = {
	id: string;
	title?: string;
	emptyMessage: ReactNode;
	searchKeys: (keyof Row)[];
	makeColumns: (hideProgramName?: boolean, hideLocalPartner?: boolean, t?: DataTableTranslator) => ColumnDef<Row>[];
	sortOptions?: {
		id: string;
		label: string;
	}[];
	initialSorting?: SortingState;
	showColumnVisibilitySelector?: boolean;
	showEntityIdColumn?: boolean;
	showRowsPerPageSelector?: boolean;
	pageSizeOptions?: number[];
};
