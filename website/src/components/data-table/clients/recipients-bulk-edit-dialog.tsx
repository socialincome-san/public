'use client';

import type { Gender } from '@/generated/prisma/enums';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Callout } from '@socialincome/design-system/data-display/callout/callout';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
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
	getStartDateTargets,
	summarizeCurrentGenders,
	summarizeCurrentStartDates,
} from './recipients-bulk-edit.utils';

// The range of the recipient form
const MIN_START_DATE = new Date(2020, 0, 1);
const MAX_START_DATE = new Date(2050, 11, 31);

export type BulkEditMode = 'startDate' | 'gender';

type Props = {
	mode: BulkEditMode;
	selectedRows: RecipientTableViewRow[];
	isSubmitting: boolean;
	errorMessage: string | null;
	onClose: () => void;
	onReturnFocus: () => void;
	onApplyStartDate: (date: Date, targets: RecipientTableViewRow[]) => void;
	onApplyGender: (gender: Gender, targets: RecipientTableViewRow[]) => void;
};

export const RecipientsBulkEditDialog = ({
	mode,
	selectedRows,
	isSubmitting,
	errorMessage,
	onClose,
	onReturnFocus,
	onApplyStartDate,
	onApplyGender,
}: Props) => {
	const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
	const [selectedGender, setSelectedGender] = useState<Gender | undefined>(undefined);

	const isStartDate = mode === 'startDate';
	const targetRows = isStartDate ? getStartDateTargets(selectedRows) : selectedRows;
	const targetCount = targetRows.length;
	const skippedCount = selectedRows.length - targetCount;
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
			open
			dismissible={!isSubmitting}
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
		>
			<DialogContent
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					onReturnFocus();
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
						{skippedCount > 0 ? (
							<Alert role="status">
								<AlertDescription>
									{`${skippedCount} ${skippedCount === 1 ? 'recipient' : 'recipients'} will be skipped, because only future recipients can get a new start date.`}
								</AlertDescription>
							</Alert>
						) : null}

						<Callout title="Current values" description={currentValuesSummary} />

						{isStartDate ? (
							<div className="space-y-2">
								<Label htmlFor="bulk-start-date">Start date</Label>
								<DatePicker
									id="bulk-start-date"
									selected={selectedDate}
									onSelect={setSelectedDate}
									startMonth={MIN_START_DATE}
									endMonth={MAX_START_DATE}
									placeholder="Select start date"
									disabled={isSubmitting || targetCount === 0}
								/>
							</div>
						) : (
							<div className="space-y-2">
								<Label htmlFor="bulk-gender">Gender</Label>
								<Select
									value={selectedGender}
									onValueChange={(value) =>
										setSelectedGender(GENDER_OPTIONS.find((option) => option.value === value)?.value)
									}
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

						{errorMessage ? (
							<p role="alert" className="text-destructive text-sm">
								{errorMessage}
							</p>
						) : null}
					</div>
				</DialogBody>

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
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
