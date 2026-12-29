import type { SearchParamsPageProps } from '@/app/page-props';
import { MessagingJobsTable } from '@/app/portal/messaging/delivery-log/messaging-jobs-table';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { listMessagingJobsAction } from '@/modules/messaging/messaging.actions';
import { requireAdmin } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';

export default function MessagingDeliveryLogPage({ searchParams }: SearchParamsPageProps) {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<MessagingDeliveryLogDataLoader searchParams={searchParams} />
		</Suspense>
	);
}

const MessagingDeliveryLogDataLoader = async ({ searchParams }: SearchParamsPageProps) => {
	const user = await requireAdmin();

	const { page, pageSize } = tableQueryFromSearchParams(await searchParams, user.tablePageSize);

	const result = await listMessagingJobsAction({ page, pageSize });

	return (
		<MessagingJobsTable
			rows={result.success ? result.data.rows : []}
			error={result.success ? null : result.error}
			page={page}
			pageSize={pageSize}
			totalCount={result.success ? result.data.totalCount : 0}
		/>
	);
};
