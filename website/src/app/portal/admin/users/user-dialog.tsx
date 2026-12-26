'use client';

import { auditLogTab } from '@/components/audit/audit-log-tab';
import { RecordDialog } from '@/components/data-table/clients/record-dialog';
import { retrieveErrorMessage } from '@/lib/utils/error-message';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { useState } from 'react';
import UsersForm from './users-form';

type Props = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	userId?: string;
};

export const UserDialog = ({ open, onOpenChange, userId }: Props) => {
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const handleError = (error: unknown) => {
		setErrorMessage(`Error updating user: ${retrieveErrorMessage(error)}`);
		console.error('User Form Error', { error });
	};

	const handleOpenChange = (nextOpen: boolean) => {
		setErrorMessage(null);
		onOpenChange(nextOpen);
	};

	return (
		<RecordDialog
			open={open}
			onOpenChange={handleOpenChange}
			title={userId ? 'Edit user' : 'Add user'}
			tabs={userId ? [auditLogTab('user', userId)] : []}
		>
			{errorMessage && (
				<Alert variant="destructive">
					<AlertTitle>Error</AlertTitle>
					<AlertDescription>{errorMessage}</AlertDescription>
				</Alert>
			)}

			<UsersForm
				userId={userId}
				onSuccess={() => handleOpenChange(false)}
				onCancel={() => handleOpenChange(false)}
				onError={handleError}
			/>
		</RecordDialog>
	);
};
