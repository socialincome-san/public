'use client';

import { CountryFlagCell } from '@/components/data-table/elements/country-flag-cell';
import { CurrencyCell } from '@/components/data-table/elements/currency-cell';
import { DateCell } from '@/components/data-table/elements/date-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { StatusCell } from '@/components/data-table/elements/status-cell';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { CampaignTableViewRow } from '@/modules/campaigns/campaign.types';
import { DataTableRowChevronCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { CopyUrlCell } from '../elements/copy-url-cell';

export const makeCampaignColumns = (isProgramScoped = false): ColumnDef<CampaignTableViewRow>[] => {
	return [
		...(isProgramScoped
			? []
			: [
					{
						accessorKey: 'country',
						header: (ctx) => (
							<SortableHeader ctx={ctx} sortable>
								Country
							</SortableHeader>
						),
						cell: ({ row }) => <CountryFlagCell country={row.original.country} size="md" />,
					} satisfies ColumnDef<CampaignTableViewRow>,
				]),
		{
			accessorKey: 'title',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Title
				</SortableHeader>
			),
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		...(isProgramScoped
			? [
					{
						accessorKey: 'currency',
						header: (ctx) => (
							<SortableHeader ctx={ctx} sortable>
								Currency
							</SortableHeader>
						),
						cell: (ctx) => <TextCell ctx={ctx} />,
					} satisfies ColumnDef<CampaignTableViewRow>,
				]
			: [
					{
						accessorKey: 'authorEmail',
						header: (ctx) => (
							<SortableHeader ctx={ctx} sortable>
								Author email
							</SortableHeader>
						),
						cell: (ctx) => <TextCell ctx={ctx} />,
					} satisfies ColumnDef<CampaignTableViewRow>,
					{
						accessorKey: 'amountCollected',
						header: (ctx) => (
							<SortableHeader ctx={ctx} sortable>
								Raised
							</SortableHeader>
						),
						cell: (ctx) => <CurrencyCell ctx={ctx} currency={ctx.row.original.currency} />,
					} satisfies ColumnDef<CampaignTableViewRow>,
				]),
		{
			accessorKey: 'endDate',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					End Date
				</SortableHeader>
			),
			cell: (ctx) => <DateCell ctx={ctx} />,
		},
		{
			accessorKey: 'isActive',
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Status
				</SortableHeader>
			),
			cell: (ctx) => <StatusCell ctx={ctx} variant="campaign" />,
		},
		...(isProgramScoped
			? []
			: [
					{
						accessorKey: 'programName',
						header: (ctx) => (
							<SortableHeader ctx={ctx} sortable>
								Program
							</SortableHeader>
						),
						cell: (ctx) => <TextCell ctx={ctx} />,
					} satisfies ColumnDef<CampaignTableViewRow>,
				]),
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
			id: 'link',
			accessorFn: (row) => {
				const origin = typeof window !== 'undefined' ? window.location.origin : '';

				return row.link ? `${origin}${row.link}` : null;
			},
			header: (ctx) => (
				<SortableHeader ctx={ctx} sortable>
					Link
				</SortableHeader>
			),
			cell: (ctx) => (ctx.getValue() ? <CopyUrlCell ctx={ctx} /> : null),
		},
		{
			id: 'actions',
			header: '',
			enableHiding: false,
			cell: () => <DataTableRowChevronCell />,
		},
	];
};

export const makeProgramCampaignColumns = () => makeCampaignColumns(true);
