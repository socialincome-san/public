import { mapContactFormFieldsWithRequiredEmail } from '@/components/dynamic-form/contact-form-input-mapper';
import type { ContactFormFields } from '@/components/dynamic-form/contact-form-schemas';
import { requireFormValue } from '@/components/dynamic-form/helper';
import { type LocalPartnerCreateInput, type LocalPartnerUpdateInput } from '@/modules/local-partners/local-partner.schemas';
import type { LocalPartnerPayload } from '@/modules/local-partners/local-partner.types';
import { LocalPartnerFormSchema } from './local-partners-form';

export const buildUpdateLocalPartnerInput = (
	schema: LocalPartnerFormSchema,
	localPartner: LocalPartnerPayload,
	contactFields: ContactFormFields,
): LocalPartnerUpdateInput => {
	return {
		id: localPartner.id,
		name: requireFormValue(schema.fields.name),
		slug: requireFormValue(schema.fields.slug),
		focuses: schema.fields.focuses.value ?? [],
		contact: mapContactFormFieldsWithRequiredEmail(contactFields),
	};
};

export const buildCreateLocalPartnerInput = (
	schema: LocalPartnerFormSchema,
	contactFields: ContactFormFields,
): LocalPartnerCreateInput => {
	return {
		name: requireFormValue(schema.fields.name),
		slug: requireFormValue(schema.fields.slug),
		focuses: schema.fields.focuses.value ?? [],
		contact: mapContactFormFieldsWithRequiredEmail(contactFields),
	};
};
