'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { IdCell } from '@/components/data-table/elements/id-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { LocalPartnerTableViewRow } from '@/modules/local-partners/local-partner.types';
import { DataTableRowChevronCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { CountryFlagCell } from '../elements/country-flag-cell';

export const makeLocalPartnerColumns = (hideFocuses = false): ColumnDef<LocalPartnerTableViewRow>[] => {
	const columns: ColumnDef<LocalPartnerTableViewRow>[] = [
		{
			accessorKey: 'country',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Flag
				</SortableHeader>
			),
			cell: (ctx) => <CountryFlagCell country={ctx.row.original.country} size="md" />,
		},
		{
			accessorKey: 'firebaseAuthUserId',
			header: 'Firebase Auth User ID',
			cell: (ctx) => <IdCell ctx={ctx} />,
		},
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
			accessorKey: 'contactPerson',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Contact Person
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'email',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Email
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'contactNumber',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Contact Number
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
	];

	if (!hideFocuses) {
		columns.push({
			accessorKey: 'focuses',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Focuses
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		});
	}

	columns.push(
		{
			accessorKey: 'recipientsCount',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Recipients
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'candidatesCount',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Candidates
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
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
	);

	return columns;
};
