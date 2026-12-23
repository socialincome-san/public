'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { FocusTableViewRow } from '@/modules/focuses/focus.types';
import {
	DataTableRowChevronCell,
	DataTableValueCell,
} from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';

export const makeFocusColumns = (): ColumnDef<FocusTableViewRow>[] => [
	{
		accessorKey: 'name',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Name
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'programsCount',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Programs
			</SortableHeader>
		),
		cell: ({ row }) => <DataTableValueCell value={row.original.programsCount} />,
	},
	{
		accessorKey: 'localPartnersCount',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Local Partners
			</SortableHeader>
		),
		cell: ({ row }) => <DataTableValueCell value={row.original.localPartnersCount} />,
	},
	{
		accessorKey: 'recipientsCount',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Recipients
			</SortableHeader>
		),
		cell: ({ row }) => <DataTableValueCell value={row.original.recipientsCount} />,
	},
	{
		accessorKey: 'candidatesCount',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Candidates
			</SortableHeader>
		),
		cell: ({ row }) => <DataTableValueCell value={row.original.candidatesCount} />,
	},
	{
		accessorKey: 'createdAt',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Created
			</SortableHeader>
		),
		cell: (ctx) => <DateCell ctx={ctx} />,
	},
	{
		id: 'actions',
		header: '',
		enableHiding: false,
		cell: () => <DataTableRowChevronCell />,
	},
];
