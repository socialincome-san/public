import { CountryCode, Currency, NetworkTechnology, SanctionRegime } from '@/generated/prisma/enums';
import { tableQueryFilterSchema, tableQuerySchema } from '@/lib/table-query-schema';
import { z } from 'zod';
import { AVERAGE_MONTHLY_INCOME_MAX, AVERAGE_MONTHLY_INCOME_MIN, AVERAGE_MONTHLY_INCOME_STEP } from './country.types';

const sourceLinkSchema = z.object({
	text: z.string().trim().min(1),
	href: z.string().trim().min(1),
});

export const countryCreateInputSchema = z.object({
	isoCode: z.nativeEnum(CountryCode),
	isActive: z.boolean().optional().default(false),
	currency: z.nativeEnum(Currency),
	defaultPayoutAmount: z.coerce.number().positive('Default payout amount must be greater than 0.'),
	averageMonthlyIncome: z.coerce
		.number()
		.min(AVERAGE_MONTHLY_INCOME_MIN, `Average monthly income must be at least ${AVERAGE_MONTHLY_INCOME_MIN}.`)
		.max(AVERAGE_MONTHLY_INCOME_MAX, `Average monthly income must be at most ${AVERAGE_MONTHLY_INCOME_MAX}.`)
		.multipleOf(AVERAGE_MONTHLY_INCOME_STEP, `Average monthly income must be a multiple of ${AVERAGE_MONTHLY_INCOME_STEP}.`)
		.nullable()
		.optional()
		.default(null),
	microfinanceIndex: z.coerce.number().min(0).max(10).nullable().optional().default(null),
	cashConditionOverride: z.boolean().optional().default(false),
	populationCoverage: z.coerce.number().min(0).max(100).nullable().optional().default(null),
	networkTechnology: z.nativeEnum(NetworkTechnology).nullable().optional().default(null),
	latestSurveyDate: z.coerce.date().nullable().optional().default(null),
	mobileMoneyProviderIds: z.array(z.string().trim().min(1)).optional().default([]),
	mobileMoneyConditionOverride: z.boolean().optional().default(false),
	sanctions: z.array(z.nativeEnum(SanctionRegime)).optional().default([]),
	microfinanceSourceLink: sourceLinkSchema.nullable().optional().default(null),
	networkSourceLink: sourceLinkSchema.nullable().optional().default(null),
});

export const countryUpdateInputSchema = countryCreateInputSchema.extend({
	id: z.string().trim().min(1, 'Country id is required.'),
});

export const countryIdSchema = z.string().trim().min(1, 'Country id is required.');

export const countryTableQuerySchema = tableQuerySchema.extend({
	mobileMoneyProviderId: tableQueryFilterSchema,
});

export const countryIsoCodesSchema = z.array(z.string());

export const countryPageIsoCodeSchema = z.string();

export const countryStatisticsComparisonSchema = z.object({
	countryCode: z.nativeEnum(CountryCode),
	visitorCountryCode: z.nativeEnum(CountryCode),
});

export type CountryCreateInput = z.infer<typeof countryCreateInputSchema>;
export type CountryUpdateInput = z.infer<typeof countryUpdateInputSchema>;
