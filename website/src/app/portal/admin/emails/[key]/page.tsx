import type { AnySearchParams } from '@/app/page-props';
import SentMailsTable from '@/app/portal/admin/sent-mails/sent-mails-table';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { getEmailAutomations } from '@/modules/mail/mail-catalog.cache';
import { getEmailCatalogDetail } from '@/modules/mail/mail-catalog.service';
import { getPaginatedSentEmailTableView } from '@/modules/mail/mail.service';
import type { EmailAutomationView, EmailCatalogDetail } from '@/modules/mail/mail.types';
import { requireAdmin } from '@/server/session';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { EmailPreview } from '@socialincome/design-system/data-display/email-preview/email-preview';
import { RecordSummary } from '@socialincome/design-system/data-display/record-summary/record-summary';
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@socialincome/design-system/data-display/table/table';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { TabNavigation } from '@socialincome/design-system/navigation/tab-navigation/tab-navigation';
import { Suspense } from 'react';
import { SendTestEmailForm } from './send-test-email-form';

type EmailPageProps = {
	params: Promise<{ key: string }>;
	searchParams: Promise<AnySearchParams>;
};

export default function EmailPage(props: EmailPageProps) {
	return (
		<Suspense fallback={<AppLoadingSkeleton />}>
			<EmailDataLoader {...props} />
		</Suspense>
	);
}

const EmailDataLoader = async ({ params, searchParams }: EmailPageProps) => {
	const user = await requireAdmin();
	const { key } = await params;
	const query = await searchParams;
	const language = typeof query.language === 'string' ? query.language : undefined;
	const result = await getEmailCatalogDetail(user.id, key, language);
	if (!result.success) {
		return (
			<Alert variant="destructive">
				<AlertDescription>{result.error}</AlertDescription>
			</Alert>
		);
	}

	const email = result.data;
	const tableQuery = tableQueryFromSearchParams(query);
	// Every type sent from the code has a log, even one switched off, e.g. the welcome series before the go-live.
	const hasLog = email.sentCount !== null;
	const logResult = hasLog ? await getPaginatedSentEmailTableView(user.id, tableQuery, key) : null;
	const automationsResult = hasLog ? null : await getEmailAutomations(key);
	const automations = automationsResult?.success ? automationsResult.data : [];
	const automationsError = automationsResult && !automationsResult.success ? automationsResult.error : null;

	return (
		<div className="space-y-10">
			<RecordSummary
				title={email.name}
				identifier={email.key}
				aside={<Badge variant={statusBadgeVariant[email.status]}>{email.status}</Badge>}
				columns={4}
				fields={[
					{ label: 'What', value: email.description },
					{ label: 'When', value: email.trigger },
					{ label: 'Sent by', value: email.source },
					{ label: 'Audience', value: `${email.audience} · ${email.category}` },
					{ label: 'Languages', badges: email.languages },
					{ label: 'Receivers', value: receiversLabel(email) },
					{ label: 'Sent', value: email.sentCount ?? 'Not tracked' },
					{ label: 'Last sent', value: email.lastSentAt ? dateFormat.format(email.lastSentAt) : '—' },
				]}
				section={{
					title: sectionTitle(email, automations),
					content: (
						<EmailDetailSection
							email={email}
							automations={automations}
							automationsError={automationsError}
							adminEmail={user.email ?? ''}
						/>
					),
				}}
			/>

			{logResult && (
				<SentMailsTable
					rows={logResult.success ? logResult.data.tableRows : []}
					error={logResult.success ? null : logResult.error}
					query={{ ...tableQuery, totalRows: logResult.success ? logResult.data.totalCount : 0 }}
				/>
			)}
		</div>
	);
};

type EmailDetailSectionProps = {
	email: EmailCatalogDetail;
	automations: EmailAutomationView[];
	automationsError: string | null;
	adminEmail: string;
};

const EmailDetailSection = ({ email, automations, automationsError, adminEmail }: EmailDetailSectionProps) => {
	const preview = email.preview;
	if (preview) {
		return (
			<div className="space-y-4">
				{email.languages.length > 1 && (
					<TabNavigation
						variant="segmented"
						label="Preview language"
						links={email.languages.map((language) => ({
							href: `/portal/admin/emails/${email.key}?language=${language}`,
							label: language.toUpperCase(),
							active: language === preview.language,
						}))}
					/>
				)}
				<SendTestEmailForm emailKey={email.key} language={preview.language} defaultEmail={adminEmail} />
				<EmailPreview
					headers={[
						{ label: 'From', value: preview.from },
						{ label: 'To', value: preview.to },
						{ label: 'Subject', value: preview.subject },
					]}
					body={preview.body}
					html={preview.html ? { document: preview.html, title: `Email: ${preview.subject}` } : undefined}
					footnote={
						preview.sendgridTemplateId
							? `SendGrid renders the dynamic template ${preview.sendgridTemplateId} with the same data; this is the plain-text version stored in the log.`
							: `Rendered with sample data in ${languageNames.of(preview.language) ?? preview.language}.`
					}
				/>
			</div>
		);
	}

	if (email.previewError || automationsError) {
		return (
			<Alert variant="destructive">
				<AlertDescription>{email.previewError ?? automationsError}</AlertDescription>
			</Alert>
		);
	}

	if (automations.length > 0) {
		return (
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Automation</TableHead>
						<TableHead>Status</TableHead>
						<TableHead>Step</TableHead>
						<TableHead>When</TableHead>
						<TableHead>Subject</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{automations.flatMap((automation) =>
						automation.steps.map((step) => (
							// Subjects may repeat within an automation, step numbers do not.
							<TableRow key={`${automation.name}-${step.number}`}>
								<TableCell>{automation.name}</TableCell>
								<TableCell>
									<Badge variant={automation.status === 'live' ? 'verified' : 'secondary'}>{automation.status}</Badge>
								</TableCell>
								<TableCell>{step.number}</TableCell>
								<TableCell>{step.delay}</TableCell>
								<TableCell>{step.subject}</TableCell>
							</TableRow>
						)),
					)}
				</TableBody>
			</Table>
		);
	}

	return (
		<Alert>
			<AlertDescription>
				{email.status === 'planned'
					? 'Not built yet. Once it is, the preview and every sent email show up here.'
					: `Sent by ${email.source}; its content and log live there, not in this portal.`}
			</AlertDescription>
		</Alert>
	);
};

const statusBadgeVariant = { live: 'verified', planned: 'secondary', external: 'default' } as const;

const dateFormat = new Intl.DateTimeFormat('de-CH', { dateStyle: 'short', timeStyle: 'short' });

const languageNames = new Intl.DisplayNames('en', { type: 'language' });

const receiversLabel = (email: EmailCatalogDetail) => {
	if (email.status !== 'live') {
		return '—';
	}
	if (email.audience === 'staff') {
		return email.receivers.length > 0 ? email.receivers.join(', ') : 'Not set';
	}

	return email.audience;
};

const sectionTitle = (email: EmailCatalogDetail, automations: EmailAutomationView[]) => {
	if (email.preview) {
		return 'Preview with sample data';
	}

	return automations.length > 0 ? 'SendGrid automation, live from SendGrid' : 'Content';
};
