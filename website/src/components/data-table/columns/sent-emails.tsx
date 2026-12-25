'use client';

import { DateCell } from '@/components/data-table/elements/date-cell';
import { SentEmailErrorCell } from '@/components/data-table/elements/sent-email-error-cell';
import { SentEmailSubjectCell } from '@/components/data-table/elements/sent-email-subject-cell';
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
		cell: (ctx) => <SentEmailSubjectCell email={ctx.row.original} />,
	},
	{
		accessorKey: 'errorMessage',
		header: (ctx) => (
			<SortableHeader ctx={ctx} sortable>
				Error
			</SortableHeader>
		),
		cell: (ctx) => <SentEmailErrorCell errorMessage={ctx.row.original.errorMessage} />,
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
