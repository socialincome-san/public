'use client';

import { auditLogTab } from '@/components/audit/audit-log-tab';
import { RecordTableTab } from '@/components/data-table/clients/record-table-tab';
import { recipientPayoutsTableConfig } from '@/components/data-table/configs/payouts-table.config';
import { recipientSurveysTableConfig } from '@/components/data-table/configs/surveys-table.config';
import { RecipientForm } from '@/components/recipient/recipient-form';
import { RecipientReviewTab } from '@/components/recipient/recipient-review-tab';
import { retrieveErrorMessage } from '@/lib/utils/error-message';
import type { Session } from '@/modules/auth/auth.types';
import { getPayoutTableViewAction } from '@/modules/payouts/payout.actions';
import { getSurveyTableViewAction } from '@/modules/surveys/survey.actions';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@socialincome/design-system/overlays/dialog/dialog';
import { TabbedDialog } from '@socialincome/design-system/overlays/tabbed-dialog/tabbed-dialog';

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	recipientId?: string;
	programId?: string;
	sessionType: Session['type'];
	errorMessage: string | null;
	onError: (error: string) => void;
	defaultTab?: 'details' | 'review';
};

export const RecipientDialog = ({
	open,
	onOpenChange,
	recipientId,
	programId,
	sessionType,
	errorMessage,
	onError,
	defaultTab,
}: Props) => {
	const handleError = (error: unknown) => {
		const errorMessage = retrieveErrorMessage(error);
		onError(`Error saving recipient: ${errorMessage}`);
		console.error('Recipient Form Error', { error });
	};

	const form = (
		<>
			{errorMessage && (
				<Alert variant="destructive">
					<AlertTitle>Error</AlertTitle>
					<AlertDescription>{errorMessage}</AlertDescription>
				</Alert>
			)}

			<RecipientForm
				recipientId={recipientId}
				onSuccess={() => onOpenChange(false)}
				onCancel={() => onOpenChange(false)}
				onError={handleError}
				programId={programId}
				sessionType={sessionType}
			/>
		</>
	);

	// The tabs need a portal user session; their services limit rows to operated programs
	if (recipientId && sessionType === 'user') {
		const linkParams = (key: string, id: string) => new URLSearchParams({ recipientId, [key]: id });

		return (
			<TabbedDialog
				open={open}
				onOpenChange={onOpenChange}
				title="Edit Recipient"
				defaultTab={defaultTab}
				tabs={[
					{ value: 'details', label: 'Details', content: form },
					{
						value: 'payouts',
						label: 'Payouts',
						content: (
							<RecordTableTab
								config={recipientPayoutsTableConfig}
								load={(query) => getPayoutTableViewAction({ ...query, recipientId })}
								getRowHref={(row) => `/portal/delivery/payouts?${linkParams('payoutId', row.id)}`}
							/>
						),
					},
					{
						value: 'surveys',
						label: 'Surveys',
						content: (
							<RecordTableTab
								config={recipientSurveysTableConfig}
								load={(query) => getSurveyTableViewAction({ ...query, recipientId })}
								getRowHref={(row) => `/portal/management/surveys?${linkParams('surveyId', row.id)}`}
							/>
						),
					},
					{ value: 'review', label: 'Review', content: <RecipientReviewTab recipientId={recipientId} /> },
					auditLogTab('recipient', recipientId),
				]}
			/>
		);
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent size="lg">
				<DialogHeader>
					<DialogTitle>{recipientId ? 'Edit Recipient' : 'New Recipient'}</DialogTitle>
				</DialogHeader>

				{form}
			</DialogContent>
		</Dialog>
	);
};
