'use client';

import { LinkPill } from '@socialincome/design-system/actions/link-pill/link-pill';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';

// The open dialog lives in the URL hash (`#recipients`), so a link can open it
const listeners = new Set<() => void>();

const subscribeToDialogHash = (onChange: () => void) => {
	listeners.add(onChange);
	window.addEventListener('popstate', onChange);
	window.addEventListener('hashchange', onChange);

	return () => {
		listeners.delete(onChange);
		window.removeEventListener('popstate', onChange);
		window.removeEventListener('hashchange', onChange);
	};
};

const readDialogHash = () => window.location.hash.slice(1);

// Replaces the entry, so opening and closing does not fill the history with steps
const writeDialogHash = (dialogId: string | null) => {
	const url = new URL(window.location.href);
	url.hash = dialogId ?? '';
	window.history.replaceState(window.history.state, '', url);
	listeners.forEach((notify) => notify());
};

type Props = {
	/** Names the dialog in the URL (`#recipients`), so a link can open it. */
	dialogId: string;
	title: string;
	triggerLabel: string;
	headerActions?: ReactNode;
	closeAriaLabel?: string;
	onOpenChange?: (open: boolean) => void;
	children: ReactNode;
};

export const ProgramDetailDialog = ({
	dialogId,
	title,
	triggerLabel,
	headerActions,
	closeAriaLabel = 'Close',
	onOpenChange,
	children,
}: Props) => {
	// The server never sees the hash, so a linked dialog opens once the browser takes over
	const isOpen = useSyncExternalStore(
		subscribeToDialogHash,
		() => readDialogHash() === dialogId,
		() => false,
	);

	useEffect(() => {
		onOpenChange?.(isOpen);
	}, [isOpen, onOpenChange]);

	const handleOpenChange = (open: boolean) => {
		// Closing leaves the hash alone when it already names something else
		if (open || readDialogHash() === dialogId) {
			writeDialogHash(open ? dialogId : null);
		}
	};

	return (
		<>
			<LinkPill label={triggerLabel} isOpen={isOpen} onClick={() => handleOpenChange(true)} />

			<Dialog open={isOpen} onOpenChange={handleOpenChange}>
				<DialogContent size="lg" closeLabel={closeAriaLabel}>
					<DialogHeader>
						{/* On mobile the actions drop below the title, so they never run under the close button */}
						{/* The title row is as tall as the close button, so title, actions and close button share one center line */}
						<div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
							<div className="flex min-h-10 items-center pr-8 sm:pr-0">
								<DialogTitle size="lg">{title}</DialogTitle>
							</div>
							{headerActions ? (
								<div className="flex flex-wrap items-center gap-2 sm:mr-4 sm:shrink-0">{headerActions}</div>
							) : null}
						</div>
					</DialogHeader>

					<DialogBody>
						<div className="flex flex-col gap-8">{children}</div>
					</DialogBody>
				</DialogContent>
			</Dialog>
		</>
	);
};
