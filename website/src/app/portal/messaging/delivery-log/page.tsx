import type { SearchParamsPageProps } from '@/app/page-props';
import { MessagingJobsTable } from '@/app/portal/messaging/delivery-log/messaging-jobs-table';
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

	const resolvedSearchParams = await searchParams;
	const rawPage = Array.isArray(resolvedSearchParams.page) ? resolvedSearchParams.page[0] : resolvedSearchParams.page;
	const page = Math.max(1, Number.parseInt(rawPage ?? '1', 10) || 1);

	const result = await listMessagingJobsAction({ page, pageSize: user.tablePageSize });

	return (
		<MessagingJobsTable
			rows={result.success ? result.data.rows : []}
			error={result.success ? null : result.error}
			page={page}
			pageSize={user.tablePageSize}
			totalCount={result.success ? result.data.totalCount : 0}
		/>
	);
};
