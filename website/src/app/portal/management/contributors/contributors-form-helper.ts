import {
	mapContactFormFieldsWithRequiredEmail,
	normalizeNullableString,
} from '@/components/dynamic-form/contact-form-input-mapper';
import { requireFormValue } from '@/components/dynamic-form/helper';
import type { CreateContributorInput, UpdateContributorInput } from '@/modules/contributors/contributor.schemas';
import type { ContributorPayload } from '@/modules/contributors/contributor.types';
import { ContributorFormSchema } from './contributors-form';

export const buildCreateContributorInput = (schema: ContributorFormSchema): CreateContributorInput => {
	return {
		referral: requireFormValue(schema.fields.referral),
		paymentReferenceId: normalizeNullableString(schema.fields.paymentReferenceId.value),
		contact: mapContactFormFieldsWithRequiredEmail(schema.fields.contact.fields),
	};
};

export const buildUpdateContributorsInput = (
	schema: ContributorFormSchema,
	contributor: ContributorPayload,
): UpdateContributorInput => {
	return {
		id: contributor.id,
		referral: requireFormValue(schema.fields.referral),
		paymentReferenceId: normalizeNullableString(schema.fields.paymentReferenceId.value),
		contact: mapContactFormFieldsWithRequiredEmail(schema.fields.contact.fields),
	};
};
