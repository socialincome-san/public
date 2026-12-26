'use client';

import DynamicForm, { type FormField } from '@/components/dynamic-form/dynamic-form';
import { clearFormSchemaValues, cloneFormSchema, getZodEnum } from '@/components/dynamic-form/helper';

import { ContributionSourceType, ContributionStatus, type Currency } from '@/generated/prisma/enums';
import { useEffect, useState, useTransition } from 'react';
import z from 'zod';

import { handleResult } from '@/lib/result-client';
import { allCurrencies } from '@/lib/types/currency';
import { type CampaignOption } from '@/modules/campaigns/campaign.types';
import {
	createContributionAction,
	getContributionAction,
	getContributionsOptionsAction,
	updateContributionAction,
} from '@/modules/contributions/contribution.actions';
import { type ContributionPayload } from '@/modules/contributions/contribution.types';
import { type ContributorOption } from '@/modules/contributors/contributor.types';
import { buildCreateContributionInput, buildUpdateContributionInput } from './contribution-form-helpers';

type ContributionFormProps = {
	onSuccess?: () => void;
	onError?: (error?: unknown) => void;
	onCancel?: () => void;
	contributionId?: string;
};

export type ContributionFormSchema = {
	label: string;
	fields: {
		amount: FormField<number>;
		currency: FormField<Currency>;
		amountChf: FormField<number>;
		feesChf: FormField<number>;
		contributor: FormField<string>;
		status: FormField<ContributionStatus>;
		sourceType: FormField<ContributionSourceType>;
		campaign: FormField<string>;
	};
};

const initialFormSchema: ContributionFormSchema = {
	label: 'Contribution',
	fields: {
		amount: {
			placeholder: 'Contribution Amount',
			label: 'Amount',
			zodSchema: z.number().positive('Amount must be positive'),
		},
		currency: {
			placeholder: 'Select currency',
			label: 'Currency Code',
			zodSchema: z.enum(allCurrencies),
			useCombobox: true,
		},
		amountChf: {
			placeholder: 'Contribution Amount in CHF',
			label: 'Amount CHF',
			zodSchema: z.number().positive('Amount must be positive'),
		},
		feesChf: {
			placeholder: 'Contribution Fees in CHF',
			label: 'Fees CHF',
			zodSchema: z.number().positive('Fees must be positive'),
		},
		contributor: {
			placeholder: 'Select Contributor',
			label: 'Contributor',
			useCombobox: true,
		},
		status: {
			placeholder: 'Contribution Status',
			label: 'Status',
			zodSchema: z.nativeEnum(ContributionStatus),
		},
		sourceType: {
			placeholder: 'Select funding source',
			label: 'Funding Source',
			zodSchema: z.nativeEnum(ContributionSourceType),
			value: ContributionSourceType.individual,
			options: [
				{ id: ContributionSourceType.individual, label: 'Individual' },
				{ id: ContributionSourceType.foundation_grant, label: 'Foundation / Grant' },
				{ id: ContributionSourceType.corporate_partner, label: 'Corporate Partner' },
			],
		},
		campaign: {
			placeholder: 'Select Campaign',
			label: 'Campaign',
		},
	},
};

export const ContributionForm = ({ onSuccess, onError, onCancel, contributionId }: ContributionFormProps) => {
	const [formSchema, setFormSchema] = useState(() => cloneFormSchema(initialFormSchema));
	const [contribution, setContribution] = useState<ContributionPayload>();
	const [optionsLoaded, setOptionsLoaded] = useState(false);
	const [isLoading, startTransition] = useTransition();

	useEffect(() => {
		startTransition(async () => {
			const optionsResult = await getContributionsOptionsAction();
			handleResult(optionsResult, {
				onSuccess: (data) => {
					const contributorEnum = getZodEnum(
						data.contributorOptions.map((c: ContributorOption) => ({
							id: c.id,
							label: c.name,
						})),
					);

					const campaignEnum = getZodEnum(
						data.campaignOptions.map((c: CampaignOption) => ({
							id: c.id,
							label: c.name,
						})),
					);

					setFormSchema((prev) => ({
						...prev,
						fields: {
							...prev.fields,
							contributor: {
								...prev.fields.contributor,
								zodSchema: z.nativeEnum(contributorEnum),
							},
							campaign: {
								...prev.fields.campaign,
								zodSchema: z.nativeEnum(campaignEnum),
							},
						},
					}));
					setOptionsLoaded(true);
				},
				onError: (error) => onError?.(error),
			});
		});
	}, [onError]);

	useEffect(() => {
		if (!contributionId || !optionsLoaded) {
			return;
		}

		startTransition(async () => {
			const result = await getContributionAction(contributionId);
			handleResult(result, {
				onSuccess: (data) => {
					setContribution(data);

					setFormSchema((prev) => {
						const next = clearFormSchemaValues(prev);

						return {
							...next,
							fields: {
								...next.fields,
								amount: { ...next.fields.amount, value: data.amount },
								currency: { ...next.fields.currency, value: data.currency },
								amountChf: { ...next.fields.amountChf, value: data.amountChf },
								feesChf: { ...next.fields.feesChf, value: data.feesChf },
								status: { ...next.fields.status, value: data.status },
								sourceType: { ...next.fields.sourceType, value: data.sourceType },
								contributor: { ...next.fields.contributor, value: data.contributor.id },
								campaign: { ...next.fields.campaign, value: data.campaign.id },
							},
						};
					});
				},
				onError: (error) => onError?.(error),
			});
		});
	}, [contributionId, onError, optionsLoaded]);

	const onSubmit = (schema: ContributionFormSchema) => {
		startTransition(async () => {
			if (contributionId && contribution?.id !== contributionId) {
				return onError?.('Contribution is still loading. Please try again.');
			}
			const response =
				contributionId && contribution
					? await updateContributionAction(buildUpdateContributionInput(schema, contribution))
					: await createContributionAction(buildCreateContributionInput(schema));
			handleResult(response, {
				onSuccess: () => onSuccess?.(),
				onError: (error) => onError?.(error),
			});
		});
	};

	const mode: 'edit' | 'add' = contributionId ? 'edit' : 'add';

	return <DynamicForm formSchema={formSchema} isLoading={isLoading} onSubmit={onSubmit} onCancel={onCancel} mode={mode} />;
};
