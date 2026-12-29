import { CellType } from '@/components/data-table/elements/types';
import { OBFUSCATED_SENTINEL } from '@/modules/recipients/recipient.types';
import { DataTableTextCell } from '@socialincome/design-system/data-display/data-table-cells/data-table-cells';
import type { RowData } from '@tanstack/react-table';

// Based on the row position, never on the real value, so the blurred width reveals nothing
const OBFUSCATED_LENGTHS = [9, 7, 10, 8, 7, 9, 8, 10, 9, 10, 7];

type Props<TData extends RowData, TValue> = CellType<TData, TValue> & {
	translatedValue?: string;
};

export const TextCell = <TData extends RowData, TValue>({ ctx, translatedValue }: Props<TData, TValue>) => {
	const value = ctx.getValue();
	const raw = !value ? '' : String(translatedValue ?? value);

	if (raw === OBFUSCATED_SENTINEL) {
		const length = OBFUSCATED_LENGTHS[ctx.row.index % OBFUSCATED_LENGTHS.length];

		return <DataTableTextCell value={raw.slice(0, length)} obfuscated />;
	}

	return <DataTableTextCell value={raw} />;
};
