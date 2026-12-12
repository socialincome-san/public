import { requireFormValue } from '@/components/dynamic-form/helper';
import { type CreateContributionInput, type UpdateContributionInput } from '@/modules/contributions/contribution.schemas';
import { type ContributionPayload } from '@/modules/contributions/contribution.types';
import { type ContributionFormSchema } from './contribution-form';

export const buildCreateContributionInput = (schema: ContributionFormSchema): CreateContributionInput => {
	return {
		amount: requireFormValue(schema.fields.amount),
		currency: requireFormValue(schema.fields.currency),
		amountChf: requireFormValue(schema.fields.amountChf),
		feesChf: requireFormValue(schema.fields.feesChf),
		status: requireFormValue(schema.fields.status),
		sourceType: requireFormValue(schema.fields.sourceType),
		contributorId: requireFormValue(schema.fields.contributor),
		campaignId: requireFormValue(schema.fields.campaign),
	};
};

export const buildUpdateContributionInput = (
	schema: ContributionFormSchema,
	existing: ContributionPayload,
): UpdateContributionInput => {
	return {
		id: existing.id,
		amount: schema.fields.amount.value ?? existing.amount,
		currency: schema.fields.currency.value ?? existing.currency,
		amountChf: schema.fields.amountChf.value ?? existing.amountChf,
		feesChf: schema.fields.feesChf.value ?? existing.feesChf,
		status: schema.fields.status.value ?? existing.status,
		sourceType: schema.fields.sourceType.value ?? existing.sourceType,
		contributorId: schema.fields.contributor.value ?? existing.contributor.id,
		campaignId: schema.fields.campaign.value ?? existing.campaign.id,
	};
};
