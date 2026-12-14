'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { StatusCell } from '@/components/data-table/elements/status-cell';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { CampaignTableViewRow } from '@/modules/campaigns/campaign.types';
import { DataTableRowChevronCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { CopyUrlCell } from '../elements/copy-url-cell';

export const makeCampaignColumns = (hideProgramName = false): ColumnDef<CampaignTableViewRow>[] => {
	return [
		{
			accessorKey: 'title',
			header: (ctx) => <SortableHeader ctx={ctx}>Title</SortableHeader>,
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'currency',
			header: (ctx) => <SortableHeader ctx={ctx}>Currency</SortableHeader>,
			cell: (ctx) => <TextCell ctx={ctx} />,
		},
		{
			accessorKey: 'endDate',
			header: (ctx) => <SortableHeader ctx={ctx}>End Date</SortableHeader>,
			cell: (ctx) => <DateCell ctx={ctx} />,
		},
		{
			accessorKey: 'isActive',
			header: (ctx) => <SortableHeader ctx={ctx}>Status</SortableHeader>,
			cell: (ctx) => <StatusCell ctx={ctx} variant="campaign" />,
		},
		...(hideProgramName
			? []
			: [
					{
						accessorKey: 'programName',
						header: (ctx) => <SortableHeader ctx={ctx}>Program</SortableHeader>,
						cell: (ctx) => <TextCell ctx={ctx} />,
					} satisfies ColumnDef<CampaignTableViewRow>,
				]),
		{
			accessorKey: 'createdAt',
			header: (ctx) => <SortableHeader ctx={ctx}>Created</SortableHeader>,
			cell: (ctx) => <DateCell ctx={ctx} />,
		},
		{
			id: 'link',
			accessorFn: (row) => {
				const origin = typeof window !== 'undefined' ? window.location.origin : '';

				return row.link ? `${origin}${row.link}` : null;
			},
			header: (ctx) => <SortableHeader ctx={ctx}>Link</SortableHeader>,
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
