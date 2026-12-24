'use client';

import { AgeCell } from '@/components/data-table/elements/age-cell';
import { CountryFlagCell } from '@/components/data-table/elements/country-flag-cell';
import { DaysSinceCell } from '@/components/data-table/elements/days-since-cell';
import { GenderCell } from '@/components/data-table/elements/gender-cell';
import { IdCell } from '@/components/data-table/elements/id-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { DataTableTranslator } from '@/components/data-table/table-config.types';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { CandidatesTableViewRow } from '@/modules/candidates/candidate.types';
import { DataTableRowChevronCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';

export const makeCandidateColumns = (
	hideProgramName = false,
	hideLocalPartner = false,
	translator?: DataTableTranslator,
	readOnly = false,
): ColumnDef<CandidatesTableViewRow>[] => {
	void hideProgramName;
	void translator;
	const columns: ColumnDef<CandidatesTableViewRow>[] = [
		{
			accessorKey: 'firebaseAuthUserId',
			header: 'Firebase Auth User ID',
			cell: (ctx) => <IdCell ctx={ctx} />,
		},
		{
			id: 'country',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Country
				</SortableHeader>
			),
			accessorFn: (row) => row.country ?? '',
			cell: ({ row }) => <CountryFlagCell country={row.original.country} size="md" />,
		},
		{
			id: 'candidate',
			accessorFn: (row) => `${row.firstName} ${row.lastName}`.trim(),
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Candidate
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'gender',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Gender
				</SortableHeader>
			),
			cell: (ctx) => <GenderCell ctx={ctx} />,
		},
		{
			accessorKey: 'dateOfBirth',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Age
				</SortableHeader>
			),
			cell: (ctx) => <AgeCell ctx={ctx} />,
		},
		{
			accessorKey: 'contactNumber',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Contact number
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
	];

	if (!hideLocalPartner) {
		columns.push({
			accessorKey: 'localPartnerName',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Local Partner
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		});
	}

	columns.push({
		id: 'onListSince',
		accessorFn: (row) => row.createdAt,
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				On list since
			</SortableHeader>
		),
		cell: ({ row }) => <DaysSinceCell date={row.original.createdAt} />,
	});

	if (!readOnly) {
		columns.push({
			id: 'actions',
			header: '',
			enableHiding: false,
			cell: () => <DataTableRowChevronCell />,
		});
	}

	return columns;
};
