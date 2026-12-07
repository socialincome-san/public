import { Gender } from '@/generated/prisma/enums';
import { allWebsiteLanguages } from '@/lib/i18n/utils';
import { COUNTRY_OPTIONS } from '@/lib/types/country';
import { now } from '@/lib/utils/now';
import { E164_OPTIONAL_PHONE_REGEX } from '@/lib/utils/regex';
import z from 'zod';
import { type FormField } from './dynamic-form';
import { getZodEnum } from './helper';

export type ContactFormFields = {
	firstName: FormField<string>;
	lastName: FormField<string>;
	callingName: FormField<string | null>;
	email: FormField<string | undefined>;
	language: FormField<string | undefined>;
	dateOfBirth: FormField<Date | undefined>;
	profession: FormField<string | null>;
	gender: FormField<Gender | undefined>;
	phone: FormField<string | undefined>;
	hasWhatsApp: FormField<boolean | undefined>;
	street: FormField<string | null>;
	number: FormField<string | null>;
	city: FormField<string | null>;
	zip: FormField<string | null>;
	country: FormField<string | undefined>;
};

export type ContactFormSchema = {
	label: string;
	fields: ContactFormFields;
};

export const getFormSchema = (options?: { isEmailRequired: boolean }): ContactFormSchema => {
	return {
		label: 'Contact',
		fields: {
			firstName: {
				placeholder: 'First Name',
				label: 'First Name',
				zodSchema: z.string().min(2, {
					message: 'Name must be at least 2 characters.',
				}),
			},
			lastName: {
				placeholder: 'Last Name',
				label: 'Last Name',
				zodSchema: z.string().min(2, {
					message: 'Name must be at least 2 characters.',
				}),
			},
			callingName: {
				placeholder: 'Calling Name',
				label: 'Calling Name',
				zodSchema: z.string().nullable(),
			},
			email: {
				placeholder: 'Email',
				label: 'Email',
				zodSchema: options?.isEmailRequired ? z.string().email() : z.string().email().or(z.literal('')).optional(),
			},
			language: {
				placeholder: 'Language',
				label: 'Language',
				zodSchema: z.nativeEnum(getZodEnum(allWebsiteLanguages.map((l) => ({ id: l, label: l })))).optional(),
			},
			dateOfBirth: {
				label: 'Date of birth',
				zodSchema: z.date().max(now(), { message: 'Too young!' }).optional(),
			},
			profession: {
				placeholder: 'Profession',
				label: 'Profession',
				zodSchema: z.string().nullable(),
			},
			gender: {
				placeholder: 'Choose Gender',
				label: 'Gender',
				zodSchema: z.nativeEnum(Gender).optional(),
			},
			phone: {
				placeholder: 'Phone Number',
				label: 'Phone Number',
				zodSchema: z
					.string()
					.regex(E164_OPTIONAL_PHONE_REGEX, 'Phone number must be empty or in valid E.164 format (e.g., +12345678901)')
					.optional(),
			},
			hasWhatsApp: {
				label: 'Has WhatsApp',
				zodSchema: z.boolean().optional(),
			},
			street: {
				placeholder: 'Street',
				label: 'Address Street',
				zodSchema: z.string().nullable(),
			},
			number: {
				placeholder: 'Number',
				label: 'Address Number',
				zodSchema: z.string().nullable(),
			},
			city: {
				placeholder: 'City',
				label: 'Address City',
				zodSchema: z.string().nullable(),
			},
			zip: {
				placeholder: 'ZIP',
				label: 'Address ZIP Code',
				zodSchema: z.string().nullable(),
			},
			country: {
				placeholder: 'Country',
				label: 'Address Country',
				useCombobox: true,
				zodSchema: z
					.nativeEnum(
						getZodEnum(
							COUNTRY_OPTIONS.map((c) => ({
								id: c.code,
								label: c.name,
							})),
						),
					)
					.optional(),
			},
		},
	};
};
