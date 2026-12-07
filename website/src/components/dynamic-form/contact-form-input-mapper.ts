import { CountryCode, Gender } from '@/generated/prisma/enums';
import { isValidCountryCode } from '@/lib/types/country';
import type { ContactFormFields } from './contact-form-schemas';

type ContactFormInputBase = {
	firstName: string;
	lastName: string;
	callingName: string | null;
	gender: Gender | null;
	language: string | null;
	dateOfBirth: Date | null;
	profession: string | null;
	phone: string | undefined;
	hasWhatsApp: boolean;
	street: string | null;
	number: string | null;
	city: string | null;
	zip: string | null;
	country: CountryCode | null;
};

type ContactFormInputWithRequiredEmail = ContactFormInputBase & {
	email: string;
};

type ContactFormInputWithNullableEmail = ContactFormInputBase & {
	email: string | null;
};

export const normalizeNullableString = (value: unknown): string | null => {
	if (typeof value !== 'string') {
		return value === null || value === undefined ? null : null;
	}
	const trimmedValue = value.trim();

	return trimmedValue === '' ? null : trimmedValue;
};

export const normalizeOptionalString = (value: unknown): string | undefined => {
	if (typeof value !== 'string') {
		return value === null || value === undefined ? undefined : undefined;
	}
	const trimmedValue = value.trim();

	return trimmedValue === '' ? undefined : trimmedValue;
};

const toString = (value: unknown) => (typeof value === 'string' ? value : '');

const mapContactFormFieldsBase = (contactFields: ContactFormFields): ContactFormInputBase => {
	const country = contactFields.country.value;

	return {
		firstName: toString(contactFields.firstName.value),
		lastName: toString(contactFields.lastName.value),
		callingName: normalizeNullableString(contactFields.callingName.value),
		gender: contactFields.gender.value ?? null,
		language: normalizeNullableString(contactFields.language.value),
		dateOfBirth: contactFields.dateOfBirth.value ?? null,
		profession: normalizeNullableString(contactFields.profession.value),
		phone: normalizeOptionalString(contactFields.phone.value),
		hasWhatsApp: !!contactFields.hasWhatsApp.value,
		street: normalizeNullableString(contactFields.street.value),
		number: normalizeNullableString(contactFields.number.value),
		city: normalizeNullableString(contactFields.city.value),
		zip: normalizeNullableString(contactFields.zip.value),
		country: country && isValidCountryCode(country) ? country : null,
	};
};

export const mapContactFormFieldsWithRequiredEmail = (
	contactFields: ContactFormFields,
): ContactFormInputWithRequiredEmail => ({
	...mapContactFormFieldsBase(contactFields),
	email: toString(contactFields.email.value),
});

export const mapContactFormFieldsWithNullableEmail = (
	contactFields: ContactFormFields,
): ContactFormInputWithNullableEmail => ({
	...mapContactFormFieldsBase(contactFields),
	email: normalizeNullableString(contactFields.email.value),
});
