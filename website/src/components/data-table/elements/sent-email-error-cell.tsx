'use client';

import { Button } from '@socialincome/design-system/actions/button/button';
import { CopyButton } from '@socialincome/design-system/actions/copy-button/copy-button';
import { DataTableTextCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@socialincome/design-system/overlays/dialog/dialog';
import { useRef, useState } from 'react';

export const SentEmailErrorCell = ({ errorMessage }: { errorMessage: string }) => {
	const [open, setOpen] = useState(false);
	const buttonRef = useRef<HTMLButtonElement>(null);

	if (!errorMessage) {
		return <DataTableTextCell />;
	}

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
				<DataTableTextCell value={errorMessage} truncated />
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
							<DialogTitle>Error</DialogTitle>
						</DialogHeader>
						<div className="flex items-start justify-between gap-2">
							<p className="min-w-0 wrap-anywhere whitespace-pre-line">{errorMessage}</p>
							<CopyButton
								value={errorMessage}
								label="Copy error"
								copiedLabel="Error copied"
								failedLabel="Could not copy error"
							/>
						</div>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
};
