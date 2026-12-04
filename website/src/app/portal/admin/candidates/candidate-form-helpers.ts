import {
	mapContactFormFieldsWithNullableEmail,
	normalizeNullableString,
	normalizeOptionalString,
} from '@/components/dynamic-form/contact-form-input-mapper';
import type { ContactFormFields } from '@/components/dynamic-form/contact-form-schemas';
import type { CandidateCreateInput, CandidateUpdateInput } from '@/modules/candidates/candidate.schemas';
import type { CandidatePayload } from '@/modules/candidates/candidate.types';
import { CandidateFormSchema } from './candidates-form';

export const buildUpdateCandidateInput = (
	schema: CandidateFormSchema,
	candidate: CandidatePayload,
	contactFields: ContactFormFields,
): CandidateUpdateInput => {
	return {
		id: candidate.id,
		suspendedAt: schema.fields.suspendedAt.value ?? null,
		suspensionReason: normalizeNullableString(schema.fields.suspensionReason.value),
		successorName: normalizeNullableString(schema.fields.successorName.value),
		termsAccepted: schema.fields.termsAccepted.value ?? false,
		localPartnerId: normalizeOptionalString(schema.fields.localPartner?.value),
		contact: mapContactFormFieldsWithNullableEmail(contactFields),
		paymentInformation: {
			mobileMoneyProviderId: normalizeOptionalString(schema.fields.paymentInformation.fields.provider.value),
			code: normalizeNullableString(schema.fields.paymentInformation.fields.code.value),
			phone: normalizeOptionalString(schema.fields.paymentInformation.fields.phone.value),
		},
	};
};

export const buildCreateCandidateInput = (
	schema: CandidateFormSchema,
	contactFields: ContactFormFields,
): CandidateCreateInput => {
	return {
		suspendedAt: schema.fields.suspendedAt.value ?? null,
		suspensionReason: normalizeNullableString(schema.fields.suspensionReason.value),
		successorName: normalizeNullableString(schema.fields.successorName.value),
		termsAccepted: schema.fields.termsAccepted.value ?? false,
		localPartnerId: normalizeOptionalString(schema.fields.localPartner?.value),
		contact: mapContactFormFieldsWithNullableEmail(contactFields),
		paymentInformation: {
			mobileMoneyProviderId: normalizeOptionalString(schema.fields.paymentInformation.fields.provider.value),
			code: normalizeNullableString(schema.fields.paymentInformation.fields.code.value),
			phone: normalizeOptionalString(schema.fields.paymentInformation.fields.phone.value),
		},
	};
};
