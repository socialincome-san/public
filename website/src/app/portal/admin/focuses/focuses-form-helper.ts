import { requireFormValue } from '@/components/dynamic-form/helper';
import type { FocusCreateInput, FocusUpdateInput } from '@/modules/focuses/focus.schemas';
import type { FocusPayload } from '@/modules/focuses/focus.types';
import type { FocusFormSchema } from './focuses-form';

export const buildCreateFocusInput = (schema: FocusFormSchema): FocusCreateInput => {
	return {
		name: requireFormValue(schema.fields.name),
		slug: requireFormValue(schema.fields.slug),
	};
};

export const buildUpdateFocusInput = (schema: FocusFormSchema, focus: FocusPayload): FocusUpdateInput => {
	return {
		id: focus.id,
		name: requireFormValue(schema.fields.name),
		slug: requireFormValue(schema.fields.slug),
	};
};
