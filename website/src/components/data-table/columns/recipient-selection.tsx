'use client';

import type { CellContext, ColumnDef } from '@/components/data-table/tanstack-table';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import { Checkbox } from '@socialincome/design-system/forms/checkbox/checkbox';
import { createContext, use, type RefObject } from 'react';

type RecipientSelection = {
	selectedIds: ReadonlySet<string>;
	allSelected: boolean;
	someSelected: boolean;
	selectAllRef: RefObject<HTMLButtonElement | null>;
	onToggleAll: () => void;
	onToggleRow: (row: RecipientTableViewRow) => void;
};

export const RecipientSelectionContext = createContext<RecipientSelection | null>(null);

const SelectAllCheckbox = () => {
	const selection = use(RecipientSelectionContext);
	if (!selection) {
		return null;
	}

	return (
		<div onClick={(event) => event.stopPropagation()}>
			<Checkbox
				ref={selection.selectAllRef}
				checked={selection.allSelected ? true : selection.someSelected ? 'indeterminate' : false}
				onCheckedChange={selection.onToggleAll}
				aria-label="Select all recipients on this page"
			/>
		</div>
	);
};

const SelectRowCheckbox = ({ row }: CellContext<RecipientTableViewRow>) => {
	const selection = use(RecipientSelectionContext);
	if (!selection) {
		return null;
	}

	return (
		<div onClick={(event) => event.stopPropagation()}>
			<Checkbox
				checked={selection.selectedIds.has(row.original.id)}
				onCheckedChange={() => selection.onToggleRow(row.original)}
				aria-label={`Select ${`${row.original.firstName} ${row.original.lastName}`.trim() || row.original.id}`}
			/>
		</div>
	);
};

// The table renders `header` and `cell` as components. They must keep their
// identity across renders, or each toggle remounts the checkbox and drops focus.
export const recipientSelectionColumn: ColumnDef<RecipientTableViewRow> = {
	id: 'select',
	enableHiding: false,
	enableSorting: false,
	header: SelectAllCheckbox,
	cell: SelectRowCheckbox,
};
