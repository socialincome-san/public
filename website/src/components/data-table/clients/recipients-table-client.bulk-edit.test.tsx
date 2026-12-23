/** @jest-environment jsdom */

import { RecipientsTableClient } from '@/components/data-table/clients/recipients-table-client';
import type { Gender } from '@/generated/prisma/enums';
import type { RecipientTableViewRow } from '@/modules/recipients/recipient.types';
import { act, useEffect, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mockSaveGenders = jest.fn();

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { custom: jest.fn(), error: jest.fn() } }));
jest.mock('next/navigation', () => ({
	useRouter: () => ({ refresh: jest.fn() }),
	useSearchParams: () => ({ get: () => null }),
}));
jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('@/modules/recipients/recipient.actions', () => ({
	bulkUpdateRecipientGendersAction: (input: unknown) => mockSaveGenders(input) as unknown,
	bulkUpdateRecipientStartDatesAction: jest.fn(),
}));
// Renders header and cell as components, like flexRender (Jest cannot load the ESM-only table package).
jest.mock('@/components/data-table/clients/configured-data-table-client', () => ({
	ConfiguredDataTableClient: ({
		rows,
		leadingColumns = [],
	}: {
		rows: RecipientTableViewRow[];
		leadingColumns?: {
			id: string;
			header: ComponentType;
			cell: ComponentType<{ row: { original: RecipientTableViewRow } }>;
		}[];
	}) =>
		leadingColumns.map(({ id, header: Header, cell: Cell }) => (
			<div key={id}>
				<Header />
				{rows.map((original) => (
					<Cell key={original.id} row={{ original }} />
				))}
			</div>
		)),
}));
jest.mock('@/components/data-table/clients/recipient-dialog', () => ({ RecipientDialog: () => null }));
jest.mock('@/components/data-table/clients/csv-upload-dialog', () => ({ CsvUploadDialog: () => null }));
jest.mock('@/components/add-recipients-from-pool/add-recipients-from-pool-dialog', () => ({
	AddRecipientsFromPoolDialog: () => null,
}));
// The dialog's select needs layout APIs jsdom lacks, so this stands in for picking a gender.
// Like Radix, it returns focus right after it unmounts.
jest.mock('@/components/data-table/clients/recipients-bulk-edit-dialog', () => ({
	RecipientsBulkEditDialog: function MockDialog({
		selectedRows,
		isSubmitting,
		errorMessage,
		onReturnFocus,
		onApplyGender,
	}: {
		selectedRows: RecipientTableViewRow[];
		isSubmitting: boolean;
		errorMessage: string | null;
		onReturnFocus: () => void;
		onApplyGender: (gender: Gender, targets: RecipientTableViewRow[]) => void;
	}) {
		useEffect(() => () => void setTimeout(onReturnFocus, 0), [onReturnFocus]);

		return (
			<div>
				<button type="button" disabled={isSubmitting} onClick={() => onApplyGender('female', selectedRows)}>
					Apply
				</button>
				<p role="alert">{errorMessage}</p>
			</div>
		);
	},
}));

const row: RecipientTableViewRow = {
	id: 'rec-1',
	firebaseAuthUserId: '',
	country: 'SL',
	firstName: 'Aminata',
	lastName: 'K.',
	paymentCode: null,
	dateOfBirth: null,
	gender: null,
	startDate: null,
	localPartnerName: null,
	suspendedAt: null,
	suspensionReason: null,
	interruptedAt: null,
	programId: 'prog-1',
	programName: null,
	payoutsReceived: 0,
	payoutsTotal: 18,
	payoutsProgressPercent: 0,
	createdAt: new Date('2026-10-23T00:00:00.000Z'),
	status: 'future',
};

const getButton = (name: string): HTMLButtonElement => {
	const button = Array.from(document.querySelectorAll('button')).find(
		(element) => (element.getAttribute('aria-label') ?? element.textContent) === name,
	);
	if (!button) {
		throw new Error(`Missing button ${name}`);
	}

	return button;
};

const click = async (name: string) => {
	await act(async () => {
		getButton(name).click();
		await Promise.resolve();
	});
	// Effects run when act ends, so focus returns only after it.
	await new Promise((resolve) => setTimeout(resolve, 5));
};

describe('RecipientsTableClient bulk edit', () => {
	let root: Root;

	beforeEach(() => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
		act(() => root.render(<RecipientsTableClient rows={[row]} error={null} />));
	});

	afterEach(() => {
		act(() => root.unmount());
		document.body.innerHTML = '';
	});

	test('keeps focus on a checkbox when it is toggled', async () => {
		const checkbox = getButton('Select Aminata K.');
		checkbox.focus();

		await click('Select Aminata K.');

		expect(checkbox.getAttribute('aria-checked')).toBe('true');
		expect(document.activeElement).toBe(checkbox);
	});

	test('shows an error and allows another try when the request rejects', async () => {
		mockSaveGenders.mockRejectedValue(new Error('Network error'));
		await click('Select Aminata K.');
		await click('Set gender');

		await click('Apply');

		expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not update recipients');
		expect(getButton('Apply').disabled).toBe(false);
	});

	test('moves focus to the select-all checkbox after applying', async () => {
		mockSaveGenders.mockResolvedValue({ success: true, data: { updatedCount: 1, skippedCount: 0, undoUpdates: [] } });
		await click('Select Aminata K.');
		await click('Set gender');

		await click('Apply');

		expect(document.activeElement).toBe(getButton('Select all recipients on this page'));
	});
});
