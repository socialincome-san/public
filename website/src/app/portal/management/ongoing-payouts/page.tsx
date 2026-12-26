import type { SearchParamsPageProps } from '@/app/page-props';
import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { ongoingPayoutsTableConfig } from '@/components/data-table/configs/ongoing-payouts-table.config';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import type { TableFilterConfig } from '@/components/data-table/table-config.types';
import { getPaginatedOngoingPayoutTableView } from '@/modules/payouts/payout.service';
import { requireSession } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';

export default function OngoingPayoutsPage({ searchParams }: SearchParamsPageProps) {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<OngoingPayoutsDataLoader searchParams={searchParams} />
		</Suspense>
	);
}

const OngoingPayoutsDataLoader = async ({ searchParams }: SearchParamsPageProps) => {
	const user = await requireSession('user');
	const resolvedSearchParams = await searchParams;
	const tableQuery = tableQueryFromSearchParams(resolvedSearchParams, user.tablePageSize);

	const result = await getPaginatedOngoingPayoutTableView(user.id, tableQuery);

	const error = result.success ? null : result.error;
	const rows = result.success ? result.data.tableRows : [];
	const totalRows = result.success ? result.data.totalCount : 0;
	const programFilterOptions = result.success ? result.data.programFilterOptions : [];
	const toolbarFilters: TableFilterConfig[] = [
		{
			id: 'program',
			queryKey: 'programId',
			label: 'Program',
			placeholder: 'All programs',
			value: tableQuery.programId,
			options: programFilterOptions.map((program) => ({ value: program.id, label: program.name })),
		},
	];

	return (
		<ConfiguredDataTableClient
			config={ongoingPayoutsTableConfig}
			titleInfoTooltip="Shows ongoing payout progress for recipients in programs you can access."
			rows={rows}
			error={error}
			query={{ ...tableQuery, totalRows }}
			toolbarFilters={toolbarFilters}
		/>
	);
};
