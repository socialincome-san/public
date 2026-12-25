'use client';

import type { SentEmailTableViewRow } from '@/modules/mail/mail.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { DataTableTextCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { EmailPreview } from '@socialincome/design-system/data-display/email-preview/email-preview';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { useState } from 'react';

type SentEmailDialogCellProps = {
	email: SentEmailTableViewRow;
	/** The cell's text, which opens the dialog with the whole email */
	field: 'subject' | 'errorMessage';
};

export const SentEmailDialogCell = ({ email, field }: SentEmailDialogCellProps) => {
	const [open, setOpen] = useState(false);

	// Scheduled emails are rendered when they are sent, so they have no content yet
	const hasContent = Boolean(email.body || email.errorMessage);
	if (!hasContent || (field === 'errorMessage' && !email.errorMessage)) {
		return <DataTableTextCell value={email[field]} />;
	}

	const subject = email.subject || '(No subject)';

	return (
		<>
			<Button type="button" variant="link" size="inline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
				{field === 'subject' ? subject : <DataTableTextCell value={email.errorMessage} truncated />}
			</Button>
			{/* Mounted only while open: a page holds up to 1000 rows */}
			{open && (
				<Dialog open onOpenChange={setOpen}>
					<DialogContent size="md" aria-describedby={undefined}>
						<DialogHeader>
							<DialogTitle>{subject}</DialogTitle>
						</DialogHeader>
						<DialogBody>
							<EmailPreview
								headers={[
									{ label: 'From', value: email.fromEmail },
									{ label: 'To', value: email.toEmail },
									...(email.errorMessage ? [{ label: 'Error', value: email.errorMessage }] : []),
								]}
								body={email.body || 'No content'}
							/>
						</DialogBody>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
};
