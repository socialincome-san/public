import type { SearchParamsPageProps } from '@/app/page-props';
import { PayoutsTableClient } from '@/app/portal/delivery/payouts/payouts-table-client';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { getPaginatedPayoutTableView } from '@/modules/payouts/payout.service';
import type { PayoutTableViewRow } from '@/modules/payouts/payout.types';
import { requireSession } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';

export default function PayoutsPage({ searchParams }: SearchParamsPageProps) {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<PayoutsDataLoader searchParams={searchParams} />
		</Suspense>
	);
}

const PayoutsDataLoader = async ({ searchParams }: SearchParamsPageProps) => {
	const user = await requireSession('user');
	const resolvedSearchParams = await searchParams;
	const tableQuery = tableQueryFromSearchParams(resolvedSearchParams, user.tablePageSize);

	const result = await getPaginatedPayoutTableView(user.id, tableQuery);

	const error = result.success ? null : result.error;
	const rows: PayoutTableViewRow[] = result.success ? result.data.tableRows : [];
	const totalRows = result.success ? result.data.totalCount : 0;
	const programFilterOptions = result.success ? result.data.programFilterOptions : [];
	const statusFilterOptions = result.success ? result.data.statusFilterOptions : [];
	const mobileMoneyProviderFilterOptions = result.success ? result.data.mobileMoneyProviderFilterOptions : [];
	const recipientFilterOptions = result.success ? result.data.recipientFilterOptions : [];

	return (
		<PayoutsTableClient
			rows={rows}
			error={error}
			query={{ ...tableQuery, totalRows }}
			programFilterOptions={programFilterOptions}
			statusFilterOptions={statusFilterOptions}
			mobileMoneyProviderFilterOptions={mobileMoneyProviderFilterOptions}
			recipientFilterOptions={recipientFilterOptions}
		/>
	);
};
