import { requireFormValue } from '@/components/dynamic-form/helper';
import type { ExpenseCreateInput, ExpenseUpdateInput } from '@/modules/expenses/expense.schemas';
import type { ExpensePayload } from '@/modules/expenses/expense.types';
import { ExpenseFormSchema } from './expenses-form';

const asString = (value: unknown): string => (typeof value === 'string' ? value : '');

export const buildCreateExpenseInput = (schema: ExpenseFormSchema): ExpenseCreateInput => {
	return {
		type: requireFormValue(schema.fields.type),
		year: Number(schema.fields.year.value),
		amountChf: Number(schema.fields.amountChf.value),
		organizationId: asString(schema.fields.organization.value).trim(),
	};
};

export const buildUpdateExpenseInput = (schema: ExpenseFormSchema, existing: ExpensePayload): ExpenseUpdateInput => {
	return {
		id: existing.id,
		type: requireFormValue(schema.fields.type),
		year: Number(schema.fields.year.value),
		amountChf: Number(schema.fields.amountChf.value),
		organizationId: asString(schema.fields.organization.value).trim(),
	};
};
