'use client';

import {
	generateTelecelCurrentMonthPayoutsAction,
	generateTelecelPayoutCsvAction,
	previewTelecelCurrentMonthPayoutsAction,
} from '@/modules/payout-processes/payout-process.actions';
import { Button } from '@socialincome/design-system/actions/button/button';
import { StepResultBox } from '@socialincome/design-system/data-display/step-result-box/step-result-box';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { format } from 'date-fns';
import { EyeIcon, PlayIcon, TableIcon } from 'lucide-react';
import { useState } from 'react';
import type { TelecelCsvPayoutProcessDialogProps } from './payout-process-dialog-props';
import { summarizeRecipients } from './payout-step-summary';

type StepResult = string | object | null;
type StepActionResult = { success: true; data: StepResult } | { success: false; error: string };

export const TelecelCsvPayoutProcessDialog = ({
	selectedDate,
	selectedMonthLabel,
	open,
	onClose,
}: TelecelCsvPayoutProcessDialogProps) => {
	const [results, setResults] = useState<Record<number, StepResult>>({});
	const [summaries, setSummaries] = useState<Record<number, string | undefined>>({});
	const monthKey = format(selectedDate, 'yyyy-MM');

	const setResult = (step: number, value: StepResult, summary?: string) => {
		setResults((previous) => ({ ...previous, [step]: value }));
		setSummaries((previous) => ({ ...previous, [step]: summary }));
	};

	const run = async (
		action: () => Promise<StepActionResult>,
		step: number,
		summarize?: (data: StepResult) => string | undefined,
	) => {
		const result = await action();
		if (!result.success) {
			setResult(step, result.error);

			return;
		}
		setResult(step, result.data ?? 'Done', summarize?.(result.data));
	};

	const steps = [
		{
			id: 1,
			title: 'Generate payout CSV',
			label: 'Generate payout CSV',
			description: `Shows the payout CSV (MSISDN, Amount, Telco) for ${selectedMonthLabel} — no changes yet.`,
			icon: <TableIcon className="h-4 w-4" />,
			variant: 'outline' as const,
			run: () => run(() => generateTelecelPayoutCsvAction({ selectedDate }), 1, summarizeRecipients),
			filename: `payouts-telecel-${monthKey}.csv`,
		},
		{
			id: 2,
			title: 'Preview payouts',
			label: 'Preview payouts (no changes)',
			description: `Previews payouts for ${selectedMonthLabel} (excluding any already paid this month) — nothing written yet.`,
			icon: <EyeIcon className="h-4 w-4" />,
			variant: 'outline' as const,
			run: () => run(() => previewTelecelCurrentMonthPayoutsAction({ selectedDate }), 2, summarizeRecipients),
			filename: `preview-payouts-telecel-${monthKey}.json`,
		},
		{
			id: 3,
			title: 'Generate payouts',
			label: 'Generate payouts (apply changes)',
			description: `Creates payouts in the database for ${selectedMonthLabel}.`,
			icon: <PlayIcon className="h-4 w-4" />,
			run: () => run(() => generateTelecelCurrentMonthPayoutsAction({ selectedDate }), 3),
			filename: `generated-payouts-telecel-${monthKey}.json`,
		},
	];

	return (
		<Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
			<DialogContent size="md">
				<DialogHeader>
					<DialogTitle>Telecel CSV upload</DialogTitle>
					<DialogDescription>
						Payout month: <span className="text-foreground font-medium">{selectedMonthLabel}</span>
					</DialogDescription>
				</DialogHeader>

				<div className="flex flex-col gap-5">
					{steps.map((step) => (
						<div key={step.id} className="bg-muted flex flex-col gap-2 rounded-2xl p-4">
							<p className="font-medium">
								Step {step.id}: {step.title}
							</p>
							<p className="text-muted-foreground mb-1 text-xs">{step.description}</p>

							<Button data-testid={`payout-step-${step.id}-button`} variant={step.variant ?? 'default'} onClick={step.run}>
								{step.icon}
								{step.label}
							</Button>

							<StepResultBox
								id={step.id}
								value={results[step.id]}
								filename={step.filename}
								summary={summaries[step.id]}
								onClear={() => setResult(step.id, null)}
							/>
						</div>
					))}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={onClose}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
