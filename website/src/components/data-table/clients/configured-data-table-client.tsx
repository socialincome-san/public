'use client';

import DataTable from '@/components/data-table/data-table';
import { useTableQueryNavigation } from '@/components/data-table/hooks/use-table-query-navigation';
import { TableQueryState } from '@/components/data-table/query-state';
import { DataTableConfig, TableFilterConfig } from '@/components/data-table/table-config.types';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { RowData } from '@tanstack/react-table';
import type { ActionMenuItem } from '../elements/action-menu';

type ConfiguredDataTableClientProps<Row extends RowData> = {
	config: DataTableConfig<Row>;
	titleInfoTooltip?: string;
	rows: Row[];
	error: string | null;
	query?: TableQueryState & { totalRows: number };
	// Defaults to syncing the query with the URL
	onQueryChange?: (patch: Partial<TableQueryState>, options?: { debounceMs?: number }) => void;
	toolbarFilters?: TableFilterConfig[];
	actionMenuItems?: ActionMenuItem[];
	onRowClick?: (row: Row) => void;
	hideProgramName?: boolean;
	hideLocalPartner?: boolean;
	showEntityIdColumn?: boolean;
	isLoading?: boolean;
	leadingColumns?: ColumnDef<Row>[];
	isRowSelected?: (row: Row) => boolean;
};

export const ConfiguredDataTableClient = <Row extends RowData>({
	config,
	titleInfoTooltip,
	rows,
	error,
	query,
	onQueryChange,
	toolbarFilters = [],
	actionMenuItems,
	onRowClick,
	hideProgramName = false,
	hideLocalPartner = false,
	showEntityIdColumn,
	isLoading = false,
	leadingColumns,
	isRowSelected,
}: ConfiguredDataTableClientProps<Row>) => {
	const { isPending, updateQuery } = useTableQueryNavigation();
	const handleQueryChange = onQueryChange ?? updateQuery;

	return (
		<DataTable
			title={config.title}
			titleInfoTooltip={titleInfoTooltip}
			error={error}
			emptyMessage={config.emptyMessage}
			data={rows}
			makeColumns={config.makeColumns}
			hideProgramName={hideProgramName}
			hideLocalPartner={hideLocalPartner}
			actionMenuItems={actionMenuItems}
			onRowClick={onRowClick}
			initialSorting={config.initialSorting}
			searchKeys={config.searchKeys}
			sortOptions={config.sortOptions}
			query={query}
			onQueryChange={query ? handleQueryChange : undefined}
			showColumnVisibilitySelector={config.showColumnVisibilitySelector}
			showEntityIdColumn={showEntityIdColumn ?? config.showEntityIdColumn}
			showRowsPerPageSelector={config.showRowsPerPageSelector}
			pageSizeOptions={config.pageSizeOptions}
			isLoading={isLoading || isPending}
			toolbarFilters={toolbarFilters}
			leadingColumns={leadingColumns}
			isRowSelected={isRowSelected}
		/>
	);
};
