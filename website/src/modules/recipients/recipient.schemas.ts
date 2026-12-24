import { CountryCode, Gender } from '@/generated/prisma/enums';
import { tableQueryFilterSchema, tableQuerySchema } from '@/lib/table-query-schema';
import { z } from 'zod';

const nullableTrimmedString = z.preprocess((value) => {
	if (typeof value !== 'string') {
		return value;
	}

	const trimmedValue = value.trim();

	return trimmedValue === '' ? null : trimmedValue;
}, z.string().nullable());

const optionalTrimmedString = z.preprocess((value) => {
	if (typeof value !== 'string') {
		return value;
	}

	const trimmedValue = value.trim();

	return trimmedValue === '' ? undefined : trimmedValue;
}, z.string().optional());

const optionalDate = z.preprocess((value) => {
	if (value === '' || value === null || value === undefined) {
		return null;
	}

	return value;
}, z.coerce.date().nullable());

const recipientContactInputSchema = z.object({
	firstName: z.string().trim().min(2, 'First name must be at least 2 characters.'),
	lastName: z.string().trim().min(2, 'Last name must be at least 2 characters.'),
	callingName: nullableTrimmedString,
	email: nullableTrimmedString,
	gender: z.nativeEnum(Gender).nullable(),
	language: nullableTrimmedString,
	dateOfBirth: optionalDate,
	profession: nullableTrimmedString,
	phone: optionalTrimmedString,
	hasWhatsApp: z.boolean().optional().default(false),
	street: nullableTrimmedString,
	number: nullableTrimmedString,
	city: nullableTrimmedString,
	zip: nullableTrimmedString,
	country: z.nativeEnum(CountryCode).nullable(),
});

const recipientPaymentInformationInputSchema = z.object({
	mobileMoneyProviderId: optionalTrimmedString,
	code: nullableTrimmedString,
	phone: optionalTrimmedString,
});

export const recipientCreateSchema = z.object({
	startDate: optionalDate,
	suspendedAt: optionalDate,
	suspensionReason: nullableTrimmedString,
	interrupted: z.boolean().optional().default(false),
	interruptionComment: nullableTrimmedString,
	successorName: nullableTrimmedString,
	termsAccepted: z.boolean().optional().default(false),
	programId: optionalTrimmedString,
	localPartnerId: optionalTrimmedString,
	contact: recipientContactInputSchema,
	paymentInformation: recipientPaymentInformationInputSchema,
});

export const recipientUpdateSchema = recipientCreateSchema.extend({
	id: z.string().trim().min(1, 'Recipient id is required.'),
});

export const recipientIdSchema = z.string().trim().min(1, 'Recipient id is required.');

export const publicRecipientProgramIdSchema = z.string('Invalid program id').trim().min(1, 'Invalid program id');

export const recipientStatusBreakdownScopeSchema = z.union([
	z.strictObject({ programId: z.string().trim().min(1) }),
	// Storyblok stores the country code in lowercase
	z.strictObject({ countryIsoCode: z.string().trim().toUpperCase().pipe(z.nativeEnum(CountryCode)) }),
	z.strictObject({ localPartnerSlug: z.string().trim().min(1) }),
]);

export const recipientSessionTypeSchema = z.enum(['user', 'local-partner', 'contributor']);

export const recipientCsvFileSchema = z.instanceof(File);

export const recipientSelfUpdateSchema = z.object({
	firstName: z.string().min(1).optional(),
	lastName: z.string().min(1).optional(),
	callingName: z.string().optional(),
	gender: z.enum(['male', 'female', 'other', 'private']).optional(),
	dateOfBirth: z.string().optional(),
	language: z.string().optional(),
	email: z.string().email().optional(),
	termsAccepted: z.boolean().optional(),
	contactPhone: z.string().nullable().optional(),
	paymentPhone: z.string().optional(),
	paymentProvider: z.string().optional(),
	successorName: z.string().optional(),
});

export type CreateRecipientInput = z.infer<typeof recipientCreateSchema>;
export type UpdateRecipientInput = z.infer<typeof recipientUpdateSchema>;
export type UpdateRecipientSelfInput = z.infer<typeof recipientSelfUpdateSchema>;

// `replaces` marks an undo: the value the undone change wrote. The update is
// refused once the recipient has another value.
export const bulkUpdateRecipientStartDateSchema = z.object({
	updates: z
		.array(
			z.object({
				recipientId: z.string().trim().min(1, 'Recipient id is required.'),
				startDate: z.coerce.date().nullable(),
				replaces: z.coerce.date().nullable().optional(),
			}),
		)
		.min(1, 'Select at least one recipient.'),
});

export const bulkUpdateRecipientGenderSchema = z.object({
	updates: z
		.array(
			z.object({
				recipientId: z.string().trim().min(1, 'Recipient id is required.'),
				gender: z.nativeEnum(Gender).nullable(),
				replaces: z.nativeEnum(Gender).nullable().optional(),
			}),
		)
		.min(1, 'Select at least one recipient.'),
});

export type BulkRecipientStartDateUpdate = z.infer<typeof bulkUpdateRecipientStartDateSchema>['updates'][number];
export type BulkRecipientGenderUpdate = z.infer<typeof bulkUpdateRecipientGenderSchema>['updates'][number];
export type BulkUpdateRecipientStartDateInput = z.infer<typeof bulkUpdateRecipientStartDateSchema>;
export type BulkUpdateRecipientGenderInput = z.infer<typeof bulkUpdateRecipientGenderSchema>;

export const recipientTableQuerySchema = tableQuerySchema.extend({
	programId: tableQueryFilterSchema,
	recipientStatus: tableQueryFilterSchema,
	localPartnerId: tableQueryFilterSchema,
});
