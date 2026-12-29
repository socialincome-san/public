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

export const UserDialog = ({ open, onOpenChange, userId }: Props) => (
	<RecordDialog
		open={open}
		onOpenChange={onOpenChange}
		title={userId ? 'Edit user' : 'Add user'}
		tabs={userId ? [auditLogTab('user', userId)] : []}
	>
		<UserDialogForm key={userId ?? 'new'} userId={userId} onClose={() => onOpenChange(false)} />
	</RecordDialog>
);

// Holds the error inside the dialog content, which unmounts on close, so a late error of one user never shows for the next
const UserDialogForm = ({ userId, onClose }: { userId?: string; onClose: () => void }) => {
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const handleError = (error: unknown) => {
		setErrorMessage(`Error updating user: ${retrieveErrorMessage(error)}`);
		console.error('User Form Error', { error });
	};

	return (
		<>
			{errorMessage && (
				<Alert variant="destructive">
					<AlertTitle>Error</AlertTitle>
					<AlertDescription>{errorMessage}</AlertDescription>
				</Alert>
			)}

			<UsersForm userId={userId} onSuccess={onClose} onCancel={onClose} onError={handleError} />
		</>
	);
};
