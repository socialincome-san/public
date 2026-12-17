import { getEmailSequencesOverview } from '@/modules/mail/mail-catalog.service';
import type { EmailSequenceOverview } from '@/modules/mail/mail.types';
import { requireAdmin } from '@/server/session';
import { TextLink } from '@socialincome/design-system/actions/text-link/text-link';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { RecordSummary } from '@socialincome/design-system/data-display/record-summary/record-summary';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@socialincome/design-system/data-display/table/table';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { Suspense } from 'react';
import { EmailsNavigation } from '../emails-navigation';

export default function EmailSeriesPage() {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<EmailSeriesDataLoader />
		</Suspense>
	);
}

const EmailSeriesDataLoader = async () => {
	const user = await requireAdmin();
	const result = await getEmailSequencesOverview(user.id);

	return (
		<div className="space-y-10">
			<EmailsNavigation active="series" />
			{result.success ? (
				<>
					{!result.data.enrollmentEnabled && (
						<Alert>
							<AlertTitle>Enrollment is off in this environment</AlertTitle>
							<AlertDescription>
								WELCOME_SEQUENCES_ENABLED is not true, so nobody new is enrolled. Emails scheduled before it was turned off
								are still sent or retried by the cron.
							</AlertDescription>
						</Alert>
					)}
					{result.data.sequences.map((sequence) => (
						<SequenceSummary key={sequence.key} sequence={sequence} enrollmentEnabled={result.data.enrollmentEnabled} />
					))}
				</>
			) : (
				<Alert variant="destructive">
					<AlertDescription>{result.error}</AlertDescription>
				</Alert>
			)}
		</div>
	);
};

const SequenceSummary = ({
	sequence,
	enrollmentEnabled,
}: {
	sequence: EmailSequenceOverview;
	enrollmentEnabled: boolean;
}) => (
	<RecordSummary
		title={sequence.name}
		identifier={sequence.key}
		aside={
			<Badge variant={enrollmentEnabled ? 'verified' : 'secondary'}>
				{enrollmentEnabled ? 'Enrollment on' : 'Enrollment off'}
			</Badge>
		}
		columns={4}
		fields={[
			{ label: 'Starts', value: sequence.starts },
			{ label: 'To', value: sequence.audience },
			{ label: 'From', value: sequence.sender },
			{ label: 'Sent by', value: 'Vercel cron every 15 minutes, which checks the condition again before each send' },
		]}
		section={{
			title: 'Steps, delays counted from the enrollment',
			content: (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Email</TableHead>
							<TableHead>When</TableHead>
							<TableHead>Condition</TableHead>
							<TableHead>Stops the rest when</TableHead>
							<TableHead>Scheduled</TableHead>
							<TableHead>Sent</TableHead>
							<TableHead>Skipped</TableHead>
							<TableHead>Failed</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{sequence.steps.map((step) => (
							<TableRow key={step.type}>
								<TableCell>
									<TextLink href={`/portal/admin/emails/${step.type}`}>{step.name}</TextLink>
								</TableCell>
								<TableCell>{step.delay}</TableCell>
								<TableCell>{step.condition}</TableCell>
								<TableCell>
									<div className="space-y-1">
										{step.stopsWhen.map((reason) => (
											<p key={reason}>{reason}</p>
										))}
									</div>
								</TableCell>
								<TableCell>{step.counts.scheduled}</TableCell>
								<TableCell>{step.counts.sent}</TableCell>
								<TableCell>{step.counts.skipped}</TableCell>
								<TableCell>{step.counts.failed}</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			),
		}}
	/>
);
