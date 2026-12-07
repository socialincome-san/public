import { requireFormValue } from '@/components/dynamic-form/helper';
import type { CreatePayoutInput, UpdatePayoutInput } from '@/modules/payouts/payout.schemas';
import type { PayoutPayload } from '@/modules/payouts/payout.types';
import type { PayoutFormSchema } from './payout-form';

export const buildCreatePayoutInput = (schema: PayoutFormSchema): CreatePayoutInput => {
	return {
		recipientId: requireFormValue(schema.fields.recipientId),
		amount: requireFormValue(schema.fields.amount),
		amountChf: schema.fields.amountChf.value ?? null,
		currency: requireFormValue(schema.fields.currency),
		paymentAt: requireFormValue(schema.fields.paymentAt),
		status: requireFormValue(schema.fields.status),
		phoneNumber: schema.fields.phoneNumber.value ?? null,
		comments: null,
	};
};

export const buildUpdatePayoutInput = (schema: PayoutFormSchema, existing: PayoutPayload): UpdatePayoutInput => {
	const data: UpdatePayoutInput = {
		id: existing.id,
		recipientId: existing.recipient.id,
		amount: requireFormValue(schema.fields.amount),
		amountChf: schema.fields.amountChf.value ?? null,
		currency: requireFormValue(schema.fields.currency),
		paymentAt: requireFormValue(schema.fields.paymentAt),
		status: requireFormValue(schema.fields.status),
		phoneNumber: schema.fields.phoneNumber.value ?? null,
		comments: existing.comments,
	};

	if (schema.fields.recipientId.value !== existing.recipient.id) {
		data.recipientId = requireFormValue(schema.fields.recipientId);
	}

	return data;
};
