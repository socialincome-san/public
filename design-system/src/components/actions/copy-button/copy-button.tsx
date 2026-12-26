'use client';

import { Check, Copy, X } from 'lucide-react';
import { type MouseEvent } from 'react';
import { useCopyToClipboard } from '../../../use-copy-to-clipboard';
import { Button } from '../button/button';

type CopyButtonProps = {
	/** The text put on the clipboard */
	value: string;
	/** Names the button for screen readers, e.g. "Copy ID to clipboard" */
	label: string;
	/** Replaces the label for a moment after copying */
	copiedLabel: string;
	/** Replaces the label for a moment when the browser refuses to copy */
	failedLabel: string;
};

/** Icon button that copies a text and briefly shows a check mark, or a cross if it failed */
export const CopyButton = ({ value, label, copiedLabel, failedLabel }: CopyButtonProps) => {
	const { copied, failed, copy } = useCopyToClipboard(1200);

	const onCopy = (event: MouseEvent<HTMLButtonElement>) => {
		// Table rows may open a detail view on click
		event.stopPropagation();
		copy(value);
	};

	const currentLabel = copied ? copiedLabel : failed ? failedLabel : label;

	return (
		<Button type="button" variant="ghost" size="icon-sm" onClick={onCopy} aria-label={currentLabel}>
			{copied && <Check className="text-confirm h-3.5 w-3.5" />}
			{failed && <X className="text-destructive h-3.5 w-3.5" />}
			{!copied && !failed && <Copy className="h-3.5 w-3.5" />}
		</Button>
	);
};
