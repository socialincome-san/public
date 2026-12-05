'use client';

import { Gender } from '@/generated/prisma/enums';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { DatePicker } from '@socialincome/design-system/forms/date-picker/date-picker';
import { Label } from '@socialincome/design-system/forms/label/label';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@socialincome/design-system/forms/select/select';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { useState } from 'react';
import {
	GENDER_OPTIONS,
	partitionStartDateTargets,
	summarizeCurrentGenders,
	summarizeCurrentStartDates,
} from './recipients-bulk-edit.utils';

export type BulkEditMode = 'startDate' | 'gender';

const isGender = (value: string): value is Gender =>
	value === Gender.male || value === Gender.female || value === Gender.other || value === Gender.private;

type Props = {
	open: boolean;
	mode: BulkEditMode;
	selectedRows: RecipientTableViewRow[];
	isSubmitting: boolean;
	errorMessage: string | null;
	onOpenChange: (open: boolean) => void;
	onReturnFocus?: () => void;
	onApplyStartDate: (date: Date, targets: RecipientTableViewRow[]) => void;
	onApplyGender: (gender: Gender, targets: RecipientTableViewRow[]) => void;
};

export const RecipientsBulkEditDialog = ({
	open,
	mode,
	selectedRows,
	isSubmitting,
	errorMessage,
	onOpenChange,
	onReturnFocus,
	onApplyStartDate,
	onApplyGender,
}: Props) => {
	const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
	const [selectedGender, setSelectedGender] = useState<Gender | undefined>(undefined);

	const isStartDate = mode === 'startDate';
	const { editable: startDateTargets, skippedActiveCount } = partitionStartDateTargets(selectedRows);
	const targetRows = isStartDate ? startDateTargets : selectedRows;
	const targetCount = targetRows.length;
	const currentValuesSummary = isStartDate
		? summarizeCurrentStartDates(selectedRows)
		: summarizeCurrentGenders(selectedRows);

	const canApply =
		!isSubmitting && targetCount > 0 && (isStartDate ? selectedDate !== undefined : selectedGender !== undefined);

	const handleSubmit = () => {
		if (!canApply) {
			return;
		}
		if (isStartDate && selectedDate) {
			onApplyStartDate(selectedDate, targetRows);
		} else if (!isStartDate && selectedGender) {
			onApplyGender(selectedGender, targetRows);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) {
					setSelectedDate(undefined);
					setSelectedGender(undefined);
				}
				onOpenChange(nextOpen);
			}}
		>
			<DialogContent
				onCloseAutoFocus={(event) => {
					if (onReturnFocus) {
						event.preventDefault();
						onReturnFocus();
					}
				}}
			>
				<DialogHeader>
					<DialogTitle>{isStartDate ? 'Set start date' : 'Set gender'}</DialogTitle>
					<DialogDescription>
						{`Applies to ${selectedRows.length} selected ${selectedRows.length === 1 ? 'recipient' : 'recipients'}.`}
					</DialogDescription>
				</DialogHeader>

				<DialogBody>
					<div className="space-y-4">
						{isStartDate && skippedActiveCount > 0 ? (
							<p className="border-warning bg-warning-foreground/40 text-foreground rounded-lg border px-3 py-2 text-sm">
								{`${skippedActiveCount} active ${skippedActiveCount === 1 ? 'recipient' : 'recipients'} will be skipped as they already started.`}
							</p>
						) : null}

						<div className="border-border bg-muted/50 space-y-1 rounded-lg border p-3">
							<p className="text-muted-foreground text-xs font-medium uppercase">Current values</p>
							<p className="text-foreground text-sm">{currentValuesSummary}</p>
						</div>

						{isStartDate ? (
							<div className="space-y-2">
								<Label htmlFor="bulk-start-date">Start date</Label>
								<DatePicker
									id="bulk-start-date"
									selected={selectedDate}
									onSelect={setSelectedDate}
									placeholder="Select start date"
									disabled={isSubmitting || targetCount === 0}
								/>
							</div>
						) : (
							<div className="space-y-2">
								<Label htmlFor="bulk-gender">Gender</Label>
								<Select
									value={selectedGender}
									onValueChange={(value) => {
										if (isGender(value)) {
											setSelectedGender(value);
										}
									}}
									disabled={isSubmitting || targetCount === 0}
								>
									<SelectTrigger id="bulk-gender" data-testid="bulk-gender-trigger">
										<SelectValue placeholder="Choose gender" />
									</SelectTrigger>
									<SelectContent>
										{GENDER_OPTIONS.map((option) => (
											<SelectItem key={option.value} value={option.value}>
												{option.label}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						)}

						{errorMessage ? <p className="text-destructive text-sm">{errorMessage}</p> : null}
					</div>
				</DialogBody>

				<DialogFooter>
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
						Cancel
					</Button>
					<Button type="button" onClick={handleSubmit} disabled={!canApply} data-testid="bulk-edit-apply-button">
						{`Apply to ${targetCount} ${targetCount === 1 ? 'recipient' : 'recipients'}`}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
