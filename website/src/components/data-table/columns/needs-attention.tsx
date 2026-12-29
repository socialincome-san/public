'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import { formatReviewDate, summarizeReviewReason } from '@/components/recipient/review-reason';
import type {
	NeedsAttentionSource,
	NeedsAttentionStatus,
	NeedsAttentionTableViewRow,
} from '@/modules/recipients/recipient.types';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import {
	DataTableRowChevronCell,
	DataTableTextCell,
} from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';

const statusBadges: Record<NeedsAttentionStatus, { label: string; variant: 'destructive' | 'verified' }> = {
	open: { label: 'Flagged', variant: 'destructive' },
	resolved: { label: 'Resolved', variant: 'verified' },
};

const sourceLabels: Record<NeedsAttentionSource, string> = {
	automatic: 'Automatically',
	manual: 'Manually',
	'automatic-and-manual': 'Automatically and manually',
};

export const makeNeedsAttentionColumns = (): ColumnDef<NeedsAttentionTableViewRow>[] => [
	{
		accessorKey: 'recipientName',
		header: (ctx) => <SortableHeader ctx={ctx}>Recipient</SortableHeader>,
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'programName',
		header: (ctx) => <SortableHeader ctx={ctx}>Program</SortableHeader>,
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'localPartnerName',
		header: (ctx) => <SortableHeader ctx={ctx}>Local Partner</SortableHeader>,
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'status',
		header: (ctx) => <SortableHeader ctx={ctx}>Status</SortableHeader>,
		cell: (ctx) => {
			const { label, variant } = statusBadges[ctx.row.original.status];

			return <Badge variant={variant}>{label}</Badge>;
		},
	},
	{
		accessorKey: 'source',
		header: (ctx) => <SortableHeader ctx={ctx}>Added</SortableHeader>,
		cell: (ctx) => <DataTableTextCell value={sourceLabels[ctx.row.original.source]} />,
	},
	{
		accessorKey: 'reasons',
		header: 'Reason',
		enableSorting: false,
		cell: (ctx) => <DataTableTextCell value={ctx.row.original.reasons.map(summarizeReviewReason).join(', ')} />,
	},
	{
		accessorKey: 'payoutsReceived',
		header: (ctx) => <SortableHeader ctx={ctx}>Payouts</SortableHeader>,
		cell: (ctx) => <DataTableTextCell value={`${ctx.row.original.payoutsReceived}/${ctx.row.original.payoutsTotal}`} />,
	},
	{
		accessorKey: 'since',
		header: (ctx) => <SortableHeader ctx={ctx}>Since</SortableHeader>,
		cell: (ctx) => <DateCell ctx={ctx} />,
	},
	{
		accessorKey: 'resolvedAt',
		header: (ctx) => <SortableHeader ctx={ctx}>Resolved</SortableHeader>,
		cell: (ctx) => {
			const { resolvedAt, resolvedByName } = ctx.row.original;

			return (
				<DataTableTextCell
					value={resolvedAt ? `${formatReviewDate(resolvedAt)}${resolvedByName ? ` by ${resolvedByName}` : ''}` : null}
				/>
			);
		},
	},
	{
		id: 'actions',
		header: '',
		enableHiding: false,
		cell: () => <DataTableRowChevronCell />,
	},
];
