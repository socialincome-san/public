import { Currency } from '@/generated/prisma/enums';
import { z } from 'zod';

const journalLanguageSchema = z.string().trim().min(1);

export const journalPageRequestSchema = z.object({
	lang: journalLanguageSchema,
	currency: z.enum([Currency.CHF, Currency.EUR, Currency.USD]),
	slug: z.string().trim().min(1),
	parentLabel: z.string(),
	homeLabel: z.string(),
});

export const journalOverviewRequestSchema = journalPageRequestSchema.pick({ lang: true, currency: true }).extend({
	labels: z.object({
		homeLabel: z.string(),
		journalLabel: z.string(),
		overviewTitle: z.string(),
		overviewDescription: z.string(),
	}),
	filter: z.object({ tagSlug: z.string().optional(), articleTypeSlug: z.string().optional() }).optional(),
});

export const journalPersonPageRequestSchema = journalPageRequestSchema.pick({ lang: true, currency: true, slug: true });

export const journalArticleRequestSchema = z.object({
	language: journalLanguageSchema,
	slug: z.string().trim().min(1),
});

export const journalLanguageRequestSchema = journalLanguageSchema;

export const journalArticlesByUuidsRequestSchema = z.object({
	language: journalLanguageSchema,
	articleUuids: z.array(z.string().trim().min(1)),
});

export const journalAuthorArticleCountsRequestSchema = z.object({
	authorIds: z.array(z.string().trim().min(1)).max(50),
});

export const journalArticlesByTagRequestSchema = z.object({
	language: journalLanguageSchema,
	tagUuid: z.string().trim().min(1),
});

export const journalArticlesByArticleTypeRequestSchema = z.object({
	language: journalLanguageSchema,
	articleTypeUuid: z.string().trim().min(1),
});

export const journalArticlesByAuthorRequestSchema = z.object({
	language: journalLanguageSchema,
	authorUuid: z.string().trim().min(1),
});
