import { ContributorReferralSource, CountryCode, Gender } from '@/generated/prisma/enums';
import { tablePageSizeSchema } from '@/lib/table-query-schema';
import { z } from 'zod';

type ProfileFormValidationMessages = {
	required: string;
	invalidEmail: string;
};

export const createProfileFormSchema = (messages: ProfileFormValidationMessages) => {
	const addressSchema = z.object({
		country: z
			.nativeEnum(CountryCode)
			.nullable()
			.refine((country) => !!country, { message: messages.required }),
		street: z.string(),
		number: z.string(),
		city: z.string(),
		zip: z.string(),
	});

	const contributorSchema = z.object({
		type: z.literal('contributor'),
		firstName: z.string().min(1, { message: messages.required }),
		lastName: z.string().min(1, { message: messages.required }),
		email: z.string().email({ message: messages.invalidEmail }),
		language: z.string().optional(),
		gender: z.nativeEnum(Gender).optional(),
		referral: z.nativeEnum(ContributorReferralSource).optional(),
		address: addressSchema,
	});

	const localPartnerSchema = z.object({
		type: z.literal('local-partner'),
		name: z.string().min(1, { message: messages.required }),
		focuses: z.array(z.string().trim().min(1, { message: messages.required })).optional(),
		firstName: z.string().min(1, { message: messages.required }),
		lastName: z.string().min(1, { message: messages.required }),
		email: z.string().email({ message: messages.invalidEmail }),
		language: z.string().optional(),
		gender: z.nativeEnum(Gender).optional(),
		address: addressSchema,
	});

	const userSchema = z.object({
		type: z.literal('user'),
		organizationId: z.string().optional(),
		tablePageSize: tablePageSizeSchema.optional(),
		firstName: z.string().min(1, { message: messages.required }),
		lastName: z.string().min(1, { message: messages.required }),
		email: z.string().email({ message: messages.invalidEmail }),
		language: z.string().optional(),
		gender: z.nativeEnum(Gender).optional(),
		address: addressSchema,
	});

	return z.discriminatedUnion('type', [contributorSchema, localPartnerSchema, userSchema]);
};

export type ProfileFormOutput = z.infer<ReturnType<typeof createProfileFormSchema>>;
export type ProfileFormInput = z.input<ReturnType<typeof createProfileFormSchema>>;
