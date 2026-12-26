import type { AnySearchParams } from '@/app/page-props';
import { MessagesTable } from '@/app/portal/messaging/delivery-log/[jobId]/messages-table';
import { SummaryCard } from '@/app/portal/messaging/delivery-log/[jobId]/summary-card';
import { SyncStatusButton } from '@/app/portal/messaging/delivery-log/[jobId]/sync-status-button';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { getMessagingJobDetailAction } from '@/modules/messaging/messaging.actions';
import { getTwilioTemplate } from '@/modules/messaging/messaging.service';
import { requireAdmin } from '@/server/session';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import Link from 'next/link';
import { Suspense } from 'react';

const MIN_MESSAGES_PAGE_SIZE = 25;

type MessagingJobDetailPageProps = {
	params: Promise<{ jobId: string }>;
	searchParams: Promise<AnySearchParams>;
};

export default function MessagingJobDetailPage(props: MessagingJobDetailPageProps) {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<MessagingJobDetailDataLoader {...props} />
		</Suspense>
	);
}

const MessagingJobDetailDataLoader = async ({ params, searchParams }: MessagingJobDetailPageProps) => {
	const user = await requireAdmin();

	const { jobId } = await params;
	const resolvedSearchParams = await searchParams;
	const query = tableQueryFromSearchParams(
		{ page: resolvedSearchParams.msgPage, pageSize: resolvedSearchParams.pageSize },
		user.tablePageSize,
	);
	// The pagination links carry the minimum too, although it is not one of the sizes to choose from
	const isMinPageSizeLink = resolvedSearchParams.pageSize === String(MIN_MESSAGES_PAGE_SIZE);
	const pageSize = isMinPageSizeLink ? MIN_MESSAGES_PAGE_SIZE : Math.max(MIN_MESSAGES_PAGE_SIZE, query.pageSize);
	const result = await getMessagingJobDetailAction(jobId, { page: query.page, pageSize });

	if (!result.success) {
		return <p className="text-destructive text-sm">{result.error}</p>;
	}

	const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID ?? null;

	const templateResult = await getTwilioTemplate(result.data.job.templateSid, user.id);
	const templateBody = templateResult.success ? templateResult.data.body : null;
	const templateError = templateResult.success ? null : templateResult.error;

	return (
		<div className="space-y-6">
			<Link href="/portal/messaging/delivery-log" className="text-muted-foreground hover:text-foreground text-sm">
				← Back to delivery log
			</Link>

			<SummaryCard
				job={result.data.job}
				templateBody={templateBody}
				templateError={templateError}
				twilioAccountSid={twilioAccountSid}
			/>
			<div className="space-y-3">
				<div className="flex items-center justify-between gap-4">
					<h3 className="text-sm font-medium">Message recipients</h3>
					<SyncStatusButton jobId={jobId} />
				</div>
				<MessagesTable jobId={jobId} messages={result.data.messages} twilioAccountSid={twilioAccountSid} />
			</div>
		</div>
	);
};
