import type { SearchParamsPageProps } from '@/app/page-props';
import { RecipientsTableClient } from '@/components/data-table/clients/recipients-table-client';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { ProgramPermission } from '@/generated/prisma/enums';
import { getPaginatedRecipientTableView } from '@/modules/recipients/recipient.service';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import { requireSession } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';

const RecipientsPage = ({ searchParams }: SearchParamsPageProps) => {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<RecipientsDataLoader searchParams={searchParams} />
		</Suspense>
	);
};

export default RecipientsPage;

const RecipientsDataLoader = async ({ searchParams }: SearchParamsPageProps) => {
	const user = await requireSession('user');
	const resolvedSearchParams = await searchParams;
	const tableQuery = tableQueryFromSearchParams(resolvedSearchParams, user.tablePageSize);

	const result = await getPaginatedRecipientTableView(user.id, tableQuery);

	const error = result.success ? null : result.error;
	const rows: RecipientTableViewRow[] = result.success ? result.data.tableRows : [];
	const readOnly = result.success ? result.data.permission !== ProgramPermission.operator : true;
	const totalRows = result.success ? result.data.totalCount : 0;
	const programFilterOptions = result.success ? result.data.programFilterOptions : [];
	const localPartnerFilterOptions = result.success ? result.data.localPartnerFilterOptions : [];

	return (
		<RecipientsTableClient
			rows={rows}
			error={error}
			readOnly={readOnly}
			query={{ ...tableQuery, totalRows }}
			programFilterOptions={programFilterOptions}
			localPartnerFilterOptions={localPartnerFilterOptions}
		/>
	);
};
