'use client';

import { AddRecipientsFromPoolDialog } from '@/components/add-recipients-from-pool/add-recipients-from-pool-dialog';
import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { RecipientSelectionContext, recipientSelectionColumn } from '@/components/data-table/columns/recipient-selection';
import { makeRecipientColumns } from '@/components/data-table/columns/recipients';
import { getRecipientsTableFilters, recipientsTableConfig } from '@/components/data-table/configs/recipients-table.config';
import { useRecordDialog } from '@/components/data-table/hooks/use-record-dialog';
import { TableQueryState } from '@/components/data-table/query-state';
import { Gender } from '@/generated/prisma/enums';
import { resultFail, type Result } from '@/lib/result';
import { downloadCsv as downloadCsvFile } from '@/lib/utils/csv';
import { formatUtcDate } from '@/lib/utils/string-utils';
import type { Session } from '@/modules/auth/auth.types';
import {
	bulkUpdateRecipientGendersAction,
	bulkUpdateRecipientStartDatesAction,
	downloadRecipientsCsvAction,
	importRecipientsCsvAction,
} from '@/modules/recipients/recipient.actions';
import type { BulkRecipientGenderUpdate, BulkRecipientStartDateUpdate } from '@/modules/recipients/recipient.schemas';
import type {
	BulkRecipientUpdateResult,
	RecipientProgramFilterOption,
	RecipientTableViewRow,
} from '@/modules/recipients/recipient.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { DownloadIcon, PlusIcon, UploadIcon, UsersIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import type { ActionMenuItem } from '../elements/action-menu';
import { CsvUploadDialog } from './csv-upload-dialog';
import { RecipientDialog } from './recipient-dialog';
import { RecipientsBulkActionBar } from './recipients-bulk-action-bar';
import { RecipientsBulkEditDialog, type BulkEditMode } from './recipients-bulk-edit-dialog';
import { formatGenderLabel, toUtcCalendarDate } from './recipients-bulk-edit.utils';
import { recipientsCsvTemplate } from './recipients-csv-template';

type Props = {
	rows: RecipientTableViewRow[];
	error: string | null;
	programId?: string;
	readOnly?: boolean;
	sessionType?: Session['type'];
	query?: TableQueryState & { totalRows: number };
	programFilterOptions?: RecipientProgramFilterOption[];
	localPartnerFilterOptions?: { id: string; name: string }[];
	showProgramFilter?: boolean;
	hideProgramName?: boolean;
};

export const RecipientsTableClient = ({
	rows,
	error,
	programId,
	readOnly,
	sessionType = 'user',
	query,
	programFilterOptions = [],
	localPartnerFilterOptions = [],
	showProgramFilter = true,
	hideProgramName = false,
}: Props) => {
	const tPool = useTranslations('add-recipients-from-pool');
	const router = useRouter();
	const canManageRecipients = sessionType === 'user';
	const isReadOnly = readOnly ?? false;
	const canBulkEdit = canManageRecipients && !isReadOnly;
	const canAddFromPool = Boolean(programId) && canManageRecipients && !isReadOnly;
	const canDownloadCsv = sessionType === 'local-partner' || !isReadOnly;
	const tableConfig = {
		...recipientsTableConfig,
		makeColumns: (hideProgram?: boolean, hideLocalPartner?: boolean) => {
			return makeRecipientColumns(hideProgram, hideLocalPartner, undefined, isReadOnly);
		},
	};
	const recipientDialog = useRecordDialog('recipientId');
	const [recipientError, setRecipientError] = useState<string | null>(null);
	const [isCsvUploadDialogOpen, setIsCsvUploadDialogOpen] = useState(false);
	const [isCsvDownloading, setIsCsvDownloading] = useState(false);
	const [isPoolDialogOpen, setIsPoolDialogOpen] = useState(false);
	const [poolDialogKey, setPoolDialogKey] = useState(0);

	// Reset row selection whenever page, search, or filters change.
	const selectionScopeKey = JSON.stringify([
		query?.page,
		query?.pageSize,
		query?.search,
		query?.programId,
		query?.recipientStatus,
		query?.localPartnerId,
	]);
	const [prevSelectionScopeKey, setPrevSelectionScopeKey] = useState(selectionScopeKey);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
	if (prevSelectionScopeKey !== selectionScopeKey) {
		setPrevSelectionScopeKey(selectionScopeKey);
		if (selectedIds.size > 0) {
			setSelectedIds(new Set());
		}
	}

	const [bulkEditMode, setBulkEditMode] = useState<BulkEditMode | null>(null);
	const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
	const [bulkError, setBulkError] = useState<string | null>(null);
	const startDateTriggerRef = useRef<HTMLButtonElement | null>(null);
	const genderTriggerRef = useRef<HTMLButtonElement | null>(null);
	const selectAllRef = useRef<HTMLButtonElement | null>(null);

	const visibleRowIds = new Set(rows.map((row) => row.id));
	const activeSelectedIds = new Set([...selectedIds].filter((id) => visibleRowIds.has(id)));
	const selectedRows = rows.filter((row) => activeSelectedIds.has(row.id));
	const allSelected = rows.length > 0 && selectedRows.length === rows.length;
	const someSelected = selectedRows.length > 0 && selectedRows.length < rows.length;

	const toggleRowSelection = (row: RecipientTableViewRow) => {
		setSelectedIds((previous) => {
			const next = new Set(previous);
			if (next.has(row.id)) {
				next.delete(row.id);
			} else {
				next.add(row.id);
			}

			return next;
		});
	};

	const toggleAllSelection = () => {
		if (allSelected) {
			setSelectedIds(new Set());

			return;
		}
		setSelectedIds(new Set(rows.map((row) => row.id)));
	};

	const showUndoToast = (message: string, onUndo: () => Promise<void>) => {
		toast.custom(
			(toastInstance) => (
				<div
					role="status"
					className="bg-primary text-primary-foreground shadow-overlay flex items-center gap-3 rounded-full px-4 py-2 text-sm scheme-dark"
				>
					<span>{message}</span>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => {
							toast.dismiss(toastInstance.id);
							void onUndo();
						}}
					>
						Undo
					</Button>
				</div>
			),
			{ duration: 6000, position: 'bottom-left' },
		);
	};

	const applyBulkEdit = async <Update,>(
		save: (input: { updates: Update[] }) => Promise<Result<BulkRecipientUpdateResult<Update>>>,
		updates: Update[],
		label: string,
	) => {
		setIsBulkSubmitting(true);
		setBulkError(null);
		const result = await save({ updates }).catch(() => resultFail('Could not update recipients. Please try again later.'));
		setIsBulkSubmitting(false);

		if (!result.success) {
			setBulkError(result.error);

			return;
		}

		setBulkEditMode(null);
		setSelectedIds(new Set());
		router.refresh();
		const { updatedCount, skippedCount, undoUpdates } = result.data;
		const skippedNote = skippedCount > 0 ? ` (${skippedCount} skipped)` : '';
		showUndoToast(
			`${label} for ${updatedCount} ${updatedCount === 1 ? 'recipient' : 'recipients'}${skippedNote}`,
			async () => {
				const undoResult = await save({ updates: undoUpdates }).catch(() =>
					resultFail('Could not undo the change. Please try again later.'),
				);
				if (!undoResult.success) {
					toast.error(undoResult.error);

					return;
				}
				router.refresh();
			},
		);
	};

	const handleApplyBulkStartDate = (selectedDate: Date, targets: RecipientTableViewRow[]) => {
		const startDate = toUtcCalendarDate(selectedDate);

		return applyBulkEdit<BulkRecipientStartDateUpdate>(
			(input) => bulkUpdateRecipientStartDatesAction(input, sessionType),
			targets.map((row) => ({ recipientId: row.id, startDate })),
			`Start date set to ${formatUtcDate(startDate)}`,
		);
	};

	const handleApplyBulkGender = (gender: Gender, targets: RecipientTableViewRow[]) =>
		applyBulkEdit<BulkRecipientGenderUpdate>(
			(input) => bulkUpdateRecipientGendersAction(input, sessionType),
			targets.map((row) => ({ recipientId: row.id, gender })),
			`Gender set to ${formatGenderLabel(gender)}`,
		);

	const openCreateRecipientDialog = () => {
		setRecipientError(null);
		recipientDialog.openCreate();
	};

	const openEditRecipientDialog = (row: RecipientTableViewRow) => {
		if (isReadOnly) {
			return;
		}

		setRecipientError(null);
		recipientDialog.openRecord(row.id);
	};

	const closeRecipientDialog = () => {
		recipientDialog.close();
		setRecipientError(null);
	};

	const handleDownloadCsv = async () => {
		if (!canDownloadCsv) {
			return;
		}

		setIsCsvDownloading(true);
		const result = await downloadRecipientsCsvAction(sessionType);
		setIsCsvDownloading(false);

		if (!result.success) {
			console.error(result.error);

			return;
		}

		downloadCsvFile(result.data, `recipients-export-${new Date().toISOString().slice(0, 10)}.csv`);
	};

	const actionMenuItems: ActionMenuItem[] = [
		{
			label: isCsvDownloading ? 'Downloading…' : 'Download CSV',
			icon: <DownloadIcon />,
			disabled: isCsvDownloading || !canDownloadCsv,
			onSelect: () => {
				void handleDownloadCsv();
			},
		},
		...(canManageRecipients
			? [
					{
						label: 'Add new recipient manually',
						icon: <PlusIcon />,
						disabled: isReadOnly,
						onSelect: openCreateRecipientDialog,
					},
					...(canAddFromPool && programId
						? [
								{
									label: 'Add recipients from pool',
									icon: <UsersIcon />,
									onSelect: () => {
										setPoolDialogKey((key) => key + 1);
										setIsPoolDialogOpen(true);
									},
								},
							]
						: []),
					{
						label: 'Upload CSV',
						icon: <UploadIcon />,
						disabled: isReadOnly,
						onSelect: () => setIsCsvUploadDialogOpen(true),
					},
				]
			: []),
	];

	return (
		<>
			<RecipientSelectionContext
				value={{
					selectedIds: activeSelectedIds,
					allSelected,
					someSelected,
					selectAllRef,
					onToggleAll: toggleAllSelection,
					onToggleRow: toggleRowSelection,
				}}
			>
				<ConfiguredDataTableClient
					config={tableConfig}
					titleInfoTooltip="Shows recipients in programs you can access."
					rows={rows}
					error={error}
					actionMenuItems={actionMenuItems}
					query={query}
					toolbarFilters={getRecipientsTableFilters({
						query,
						programFilterOptions,
						localPartnerFilterOptions,
						showProgramFilter,
					})}
					hideProgramName={hideProgramName}
					hideLocalPartner={sessionType === 'local-partner'}
					showEntityIdColumn={sessionType !== 'local-partner'}
					leadingColumns={canBulkEdit ? [recipientSelectionColumn] : undefined}
					isRowSelected={canBulkEdit ? (row) => activeSelectedIds.has(row.id) : undefined}
					onRowClick={isReadOnly ? undefined : openEditRecipientDialog}
				/>
			</RecipientSelectionContext>

			{canBulkEdit ? (
				<>
					<RecipientsBulkActionBar
						selectedCount={selectedRows.length}
						startDateButtonRef={startDateTriggerRef}
						genderButtonRef={genderTriggerRef}
						onSetStartDate={() => {
							setBulkError(null);
							setBulkEditMode('startDate');
						}}
						onSetGender={() => {
							setBulkError(null);
							setBulkEditMode('gender');
						}}
						onClearSelection={() => setSelectedIds(new Set())}
					/>
					{bulkEditMode !== null ? (
						<RecipientsBulkEditDialog
							mode={bulkEditMode}
							selectedRows={selectedRows}
							isSubmitting={isBulkSubmitting}
							errorMessage={bulkError}
							onClose={() => setBulkEditMode(null)}
							onReturnFocus={() => {
								// Applying clears the selection, which unmounts the triggers.
								const triggerRef = bulkEditMode === 'gender' ? genderTriggerRef : startDateTriggerRef;
								(triggerRef.current ?? selectAllRef.current)?.focus();
							}}
							onApplyStartDate={(date, targets) => void handleApplyBulkStartDate(date, targets)}
							onApplyGender={(gender, targets) => void handleApplyBulkGender(gender, targets)}
						/>
					) : null}
				</>
			) : null}

			{!isReadOnly && (
				<RecipientDialog
					open={recipientDialog.open}
					onOpenChange={closeRecipientDialog}
					recipientId={recipientDialog.recordId}
					programId={programId}
					sessionType={sessionType}
					errorMessage={recipientError}
					onError={setRecipientError}
				/>
			)}

			{canAddFromPool && programId && (
				<AddRecipientsFromPoolDialog
					key={poolDialogKey}
					open={isPoolDialogOpen}
					programId={programId}
					onOpenChange={setIsPoolDialogOpen}
					onAssigned={(assignedCount) => {
						setIsPoolDialogOpen(false);
						toast.success(tPool('success', { count: assignedCount }));
						router.refresh();
					}}
				/>
			)}

			<CsvUploadDialog
				open={isCsvUploadDialogOpen}
				onOpenChange={setIsCsvUploadDialogOpen}
				title="Upload recipients CSV"
				template={recipientsCsvTemplate}
				onImport={(file) => importRecipientsCsvAction(file, sessionType)}
			/>
		</>
	);
};
