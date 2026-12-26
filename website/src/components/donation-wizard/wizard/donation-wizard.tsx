'use client';

import { cn } from '@socialincome/design-system/cn';
import { useState, type ReactNode } from 'react';
import { DonationInfoCard } from '../shared/donation-info-card';
import { QrContactHintsPanel } from '../steps/step-qr-contact/qr-contact-hints-panel';
import { selectWizardShellView } from './donation-machine-selectors';
import { DonationSteps } from './donation-steps';
import type { DonationWizardStepProps } from './types';
import { WizardFooterSlotContext } from './wizard-footer';

export const DonationWizard = ({ state, send, header }: DonationWizardStepProps & { header?: ReactNode }) => {
	const shell = selectWizardShellView(state);
	const [footerSlot, setFooterSlot] = useState<HTMLDivElement | null>(null);

	return (
		<div className="flex min-h-0 flex-1 flex-col overflow-hidden" role="region" aria-label="Donation wizard">
			<div className="flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-6 sm:px-6 sm:pb-9 md:px-9">
				{header}
				<div
					className={cn(
						// Two 400px columns on desktop; a step's footer gets its own row below them (see WizardFooter)
						'mx-auto flex w-full max-w-[890px] flex-col items-stretch gap-6 lg:grid lg:grid-cols-[400px_minmax(0,1fr)]',
						// The measured content height of the monthly plan step on desktop; re-measure when its tiles or info card change
						shell.hasSharedHeight ? 'lg:min-h-[315px]' : 'lg:items-start',
					)}
				>
					<div className={shell.columnClass}>
						<WizardFooterSlotContext value={footerSlot}>
							<DonationSteps state={state} send={send} />
						</WizardFooterSlotContext>
					</div>
					{/* Before the side panels, so the tab order matches the mobile layout, where the panel comes last */}
					<div ref={setFooterSlot} className="empty:hidden lg:col-span-2 lg:row-start-2" />
					{shell.showImpactPanel && (
						<div className="w-full min-w-0 lg:col-start-2 lg:row-start-1">
							<DonationInfoCard context={state.context} />
						</div>
					)}
					{shell.showQrHintsPanel && (
						<div className="w-full min-w-0 lg:col-start-2 lg:row-start-1">
							<QrContactHintsPanel />
						</div>
					)}
				</div>
			</div>
		</div>
	);
};
