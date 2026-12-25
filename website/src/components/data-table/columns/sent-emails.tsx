'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { SentEmailDialogCell } from '@/components/data-table/elements/sent-email-dialog-cell';
import { SortableHeader } from '@/components/data-table/elements/sortable-header';
import { TextCell } from '@/components/data-table/elements/text-cell';
import type { ColumnDef } from '@/components/data-table/tanstack-table';
import type { SentEmailTableViewRow } from '@/modules/mail/mail.types';

export const makeSentEmailColumns = (): ColumnDef<SentEmailTableViewRow>[] => [
	{
		accessorKey: 'sentAt',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Sent
			</SortableHeader>
		),
		cell: (ctx) => <DateCell ctx={ctx} options={{ dateStyle: 'short', timeStyle: 'short' }} />,
	},
	{
		accessorKey: 'toEmail',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				To
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'type',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Type
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'language',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Language
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'status',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Status
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'subject',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Subject
			</SortableHeader>
		),
		cell: (ctx) => <SentEmailDialogCell email={ctx.row.original} field="subject" />,
	},
	{
		accessorKey: 'errorMessage',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Error
			</SortableHeader>
		),
		cell: (ctx) => <SentEmailDialogCell email={ctx.row.original} field="errorMessage" />,
	},
	{
		accessorKey: 'fromEmail',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				From
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
	{
		accessorKey: 'contact',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Contact
			</SortableHeader>
		),
		cell: (ctx) => <TextCell ctx={ctx} />,
	},
];
