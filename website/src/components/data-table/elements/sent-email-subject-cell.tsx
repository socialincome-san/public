'use client';

import type { SentEmailTableViewRow } from '@/modules/mail/mail.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { DataTableTextCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { EmailPreview } from '@socialincome/design-system/data-display/email-preview/email-preview';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';

export const SentEmailSubjectCell = ({ email }: { email: SentEmailTableViewRow }) => {
	const [open, setOpen] = useState(false);
	const buttonRef = useRef<HTMLButtonElement>(null);

	// Scheduled emails are rendered when they are sent, so they have no content yet
	if (!email.body) {
		return <DataTableTextCell value={email.subject} />;
	}

	const subject = email.subject || '(No subject)';

	return (
		<>
			<Button
				ref={buttonRef}
				type="button"
				variant="link"
				size="inline"
				aria-haspopup="dialog"
				onClick={() => setOpen(true)}
			>
				{subject}
			</Button>
			{/* Mounted only while open: a page holds up to 1000 rows */}
			{open && (
				<Dialog open onOpenChange={setOpen}>
					<DialogContent
						size="md"
						aria-describedby={undefined}
						onCloseAutoFocus={(event) => {
							event.preventDefault();
							buttonRef.current?.focus();
						}}
					>
						<DialogHeader>
							<DialogTitle>{subject}</DialogTitle>
						</DialogHeader>
						<DialogBody>
							<div className="flex flex-col gap-4">
								{email.errorMessage && (
									<Alert variant="destructive">
										<TriangleAlert aria-hidden />
										<AlertDescription>{email.errorMessage}</AlertDescription>
									</Alert>
								)}
								<EmailPreview
									headers={[
										{ label: 'From', value: email.fromEmail },
										{ label: 'To', value: email.toEmail },
									]}
									body={email.body}
								/>
							</div>
						</DialogBody>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
};
