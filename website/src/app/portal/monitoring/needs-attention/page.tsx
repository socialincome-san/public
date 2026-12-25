import type { SearchParamsPageProps } from '@/app/page-props';
import { NeedsAttentionTableClient } from '@/components/data-table/clients/needs-attention-table-client';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { getPaginatedNeedsAttentionTableView } from '@/modules/recipients/recipient-review.service';
import { requireSession } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';

const NeedsAttentionPage = ({ searchParams }: SearchParamsPageProps) => (
	<Suspense fallback={<AppLoadingSkeleton />}>
		<NeedsAttentionDataLoader searchParams={searchParams} />
	</Suspense>
);

export default NeedsAttentionPage;

const NeedsAttentionDataLoader = async ({ searchParams }: SearchParamsPageProps) => {
	const user = await requireSession('user');
	const tableQuery = tableQueryFromSearchParams(await searchParams);
	const result = await getPaginatedNeedsAttentionTableView(user.id, tableQuery);

	return (
		<NeedsAttentionTableClient
			rows={result.success ? result.data.tableRows : []}
			error={result.success ? null : result.error}
			query={{
				...tableQuery,
				page: result.success ? result.data.page : tableQuery.page,
				totalRows: result.success ? result.data.totalCount : 0,
			}}
			programFilterOptions={result.success ? result.data.programFilterOptions : []}
			localPartnerFilterOptions={result.success ? result.data.localPartnerFilterOptions : []}
		/>
	);
};
