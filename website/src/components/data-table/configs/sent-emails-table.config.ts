import { makeSentEmailColumns } from '@/components/data-table/columns/sent-emails';
import type { TableQueryState } from '@/components/data-table/query-state';
import { SentEmailStatus } from '@/generated/prisma/enums';
import { humanizeIdentifier } from '@/lib/utils/string-utils';
import {
	emailLanguages,
	notificationTypes,
	sentWithinDaysOptions,
	type SentEmailTableViewRow,
} from '@/modules/mail/mail.types';
import type { DataTableConfig, TableFilterConfig } from '../table-config.types';

export const sentEmailsTableConfig: DataTableConfig<SentEmailTableViewRow> = {
	id: 'admin-sent-emails',
	title: 'Sent emails',
	emptyMessage: 'No sent emails found',
	searchKeys: ['id', 'toEmail', 'type', 'subject', 'body', 'errorMessage', 'fromEmail', 'contact'],
	sortOptions: [
		{ id: 'sentAt', label: 'Sent' },
		{ id: 'toEmail', label: 'To' },
		{ id: 'type', label: 'Type' },
		{ id: 'language', label: 'Language' },
		{ id: 'status', label: 'Status' },
		{ id: 'subject', label: 'Subject' },
		{ id: 'errorMessage', label: 'Error' },
		{ id: 'fromEmail', label: 'From' },
		{ id: 'contact', label: 'Contact' },
	],
	initialSorting: [{ id: 'sentAt', desc: true }],
	makeColumns: makeSentEmailColumns,
};

export const getSentEmailsTableFilters = (query?: TableQueryState): TableFilterConfig[] =>
	query
		? [
				{
					id: 'sentWithinDays',
					queryKey: 'sentWithinDays',
					label: 'Sent',
					placeholder: 'Any time',
					value: query.sentWithinDays,
					options: [...sentWithinDaysOptions],
				},
				{
					id: 'sentEmailType',
					queryKey: 'sentEmailType',
					label: 'Type',
					placeholder: 'All types',
					value: query.sentEmailType,
					options: Object.entries(notificationTypes).map(([value, { name }]) => ({ value, label: name })),
				},
				{
					id: 'sentEmailStatus',
					queryKey: 'sentEmailStatus',
					label: 'Status',
					placeholder: 'All statuses',
					value: query.sentEmailStatus,
					options: Object.values(SentEmailStatus).map((value) => ({ value, label: humanizeIdentifier(value) })),
				},
				{
					id: 'sentEmailLanguage',
					queryKey: 'sentEmailLanguage',
					label: 'Language',
					placeholder: 'All languages',
					value: query.sentEmailLanguage,
					options: emailLanguages.map((value) => ({ value, label: value.toUpperCase() })),
				},
				{
					id: 'sentEmailError',
					queryKey: 'sentEmailError',
					label: 'Error',
					placeholder: 'With or without error',
					value: query.sentEmailError,
					options: [
						{ value: 'with', label: 'Has error' },
						{ value: 'without', label: 'No error' },
					],
				},
			]
		: [];
