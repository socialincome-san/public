import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { getSentEmailsTableFilters, sentEmailsTableConfig } from '@/components/data-table/configs/sent-emails-table.config';
import type { TableQueryState } from '@/components/data-table/query-state';
import type { SentEmailTableViewRow } from '@/modules/mail/mail.types';

export default function SentMailsTable({
	rows,
	error,
	query,
	fixedType,
}: {
	rows: SentEmailTableViewRow[];
	error: string | null;
	query?: TableQueryState & { totalRows: number };
	// Set where the page already shows one type only, so there is nothing to filter
	fixedType?: string;
}) {
	const filters = getSentEmailsTableFilters(query);

	return (
		<ConfiguredDataTableClient
			config={sentEmailsTableConfig}
			rows={rows}
			error={error}
			query={query}
			toolbarFilters={fixedType ? filters.filter(({ id }) => id !== 'sentEmailType') : filters}
		/>
	);
}
