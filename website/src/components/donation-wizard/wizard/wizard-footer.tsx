'use client';

import { createContext, use, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const WizardFooterSlotContext = createContext<HTMLElement | null>(null);

// Steps with a side panel render their footer below both columns, so the primary action sits in the same spot as in
// the full-width steps. Without a slot (before it mounts) the footer stays inline.
export const WizardFooter = ({ children }: { children: ReactNode }) => {
	const slot = use(WizardFooterSlotContext);

	return slot ? createPortal(children, slot) : children;
};
