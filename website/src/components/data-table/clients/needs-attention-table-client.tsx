'use client';

import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import {
	getNeedsAttentionTableFilters,
	needsAttentionTableConfig,
} from '@/components/data-table/configs/needs-attention-table.config';
import { useRecordDialog } from '@/components/data-table/hooks/use-record-dialog';
import { TableQueryState } from '@/components/data-table/query-state';
import type { NeedsAttentionTableViewRow, RecipientProgramFilterOption } from '@/modules/recipients/recipient.types';
import { useState } from 'react';
import { RecipientDialog } from './recipient-dialog';

type Props = {
	rows: NeedsAttentionTableViewRow[];
	error: string | null;
	query: TableQueryState & { totalRows: number };
	programFilterOptions: RecipientProgramFilterOption[];
	localPartnerFilterOptions: { id: string; name: string }[];
};

export const NeedsAttentionTableClient = ({
	rows,
	error,
	query,
	programFilterOptions,
	localPartnerFilterOptions,
}: Props) => {
	const recipientDialog = useRecordDialog('recipientId');
	const [recipientError, setRecipientError] = useState<string | null>(null);

	return (
		<>
			<ConfiguredDataTableClient
				config={needsAttentionTableConfig}
				titleInfoTooltip="Recipients flagged for review, automatically by a rule such as more payouts than the program plans, or manually. Open a recipient to see why and to unflag them with a note. Unflagged recipients are listed under the status Resolved."
				rows={rows}
				error={error}
				query={query}
				toolbarFilters={getNeedsAttentionTableFilters({ query, programFilterOptions, localPartnerFilterOptions })}
				onRowClick={(row) => {
					setRecipientError(null);
					recipientDialog.openRecord(row.id);
				}}
			/>

			<RecipientDialog
				open={recipientDialog.open}
				onOpenChange={recipientDialog.onOpenChange}
				recipientId={recipientDialog.recordId}
				sessionType="user"
				errorMessage={recipientError}
				onError={setRecipientError}
				defaultTab="review"
			/>
		</>
	);
};
