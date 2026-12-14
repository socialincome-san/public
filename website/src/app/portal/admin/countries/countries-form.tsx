'use client';

import DynamicForm, { FormField } from '@/components/dynamic-form/dynamic-form';
import { cloneFormSchema } from '@/components/dynamic-form/helper';
import { type CountryCode, type Currency, NetworkTechnology, SanctionRegime } from '@/generated/prisma/enums';
import { handleResult } from '@/lib/result-client';
import { COUNTRY_OPTIONS, isValidCountryCode } from '@/lib/types/country';
import { allCurrencies, bestGuessCurrency } from '@/lib/types/currency';
import {
	createCountryAction,
	deleteCountryAction,
	getCountryAction,
	updateCountryAction,
} from '@/modules/countries/country.actions';
import {
	AVERAGE_MONTHLY_INCOME_MAX,
	AVERAGE_MONTHLY_INCOME_MIN,
	AVERAGE_MONTHLY_INCOME_STEP,
	type CountryPayload,
	NETWORK_TECH_LABELS,
} from '@/modules/countries/country.types';
import { getRootMobileMoneyProviderOptionsAction } from '@/modules/mobile-money-providers/mobile-money-provider.actions';
import { useEffect, useState, useTransition } from 'react';
import z from 'zod';
import { buildCreateCountryInput, buildUpdateCountryInput } from './countries-form-helper';

type CountryFormProps = {
	onSuccess?: () => void;
	onError?: (error?: unknown) => void;
	onCancel?: () => void;
	countryId?: string;
};

export type CountryFormSchema = {
	label: string;
	fields: {
		countrySettings: {
			label: string;
			fields: {
				isoCode: FormField<CountryCode>;
				isActive: FormField<boolean | undefined>;
				currency: FormField<Currency>;
				defaultPayoutAmount: FormField<number>;
				averageMonthlyIncome: FormField<number | undefined>;
			};
		};
		suitabilityOfCash: {
			label: string;
			fields: {
				cashConditionOverride: FormField<boolean | undefined>;
				microfinanceIndex: FormField<number | undefined>;
				latestSurveyDate: FormField<Date | undefined>;
				microfinanceSourceText: FormField<string | undefined>;
				microfinanceSourceHref: FormField<string | undefined>;
			};
		};
		mobileMoney: {
			label: string;
			fields: {
				mobileMoneyConditionOverride: FormField<boolean | undefined>;
				mobileMoneyProviders: FormField<string[] | undefined>;
			};
		};
		mobileNetwork: {
			label: string;
			fields: {
				populationCoverage: FormField<number | undefined>;
				networkTechnology: FormField<NetworkTechnology | undefined>;
				networkSourceText: FormField<string | undefined>;
				networkSourceHref: FormField<string | undefined>;
			};
		};
		noSanctions: {
			label: string;
			fields: {
				sanctions: FormField<SanctionRegime[] | undefined>;
			};
		};
	};
};

const initialFormSchema: CountryFormSchema = {
	label: 'Country',
	fields: {
		countrySettings: {
			label: 'Country setup',
			fields: {
				isoCode: {
					label: 'Country',
					zodSchema: z.enum(COUNTRY_OPTIONS.map((c) => c.code)),
					useCombobox: true,
					options: COUNTRY_OPTIONS.map((c) => ({
						id: c.code,
						label: c.name,
					})),
					onChange: (value, form) => {
						if (typeof value !== 'string' || !isValidCountryCode(value)) {
							return;
						}
						form.setValue('countrySettings.currency', bestGuessCurrency(value), {
							shouldValidate: true,
							shouldDirty: true,
						});
					},
				},
				isActive: {
					placeholder: 'Active',
					label: 'Is Active',
					zodSchema: z.boolean().optional(),
				},
				currency: {
					label: 'Currency',
					placeholder: 'Select currency',
					useCombobox: true,
					zodSchema: z.enum(allCurrencies),
				},
				defaultPayoutAmount: {
					placeholder: '100',
					label: 'Default payout amount',
					zodSchema: z.coerce.number().positive('Default payout amount must be greater than 0.'),
				},
				averageMonthlyIncome: {
					placeholder: '5000',
					label: 'Average monthly income (donation calculator start, used as CHF, EUR or USD)',
					zodSchema: z.coerce
						.number()
						.min(AVERAGE_MONTHLY_INCOME_MIN)
						.max(AVERAGE_MONTHLY_INCOME_MAX)
						.multipleOf(AVERAGE_MONTHLY_INCOME_STEP)
						.optional(),
				},
			},
		},
		suitabilityOfCash: {
			label: 'Suitability of cash',
			fields: {
				cashConditionOverride: {
					label: 'Override automated result (set as met)',
					zodSchema: z.boolean().optional(),
				},
				microfinanceIndex: {
					placeholder: '4.92',
					label: 'MFI',
					zodSchema: z.coerce.number().min(0).max(10).optional(),
				},
				latestSurveyDate: {
					label: 'Most recent survey date',
					zodSchema: z.coerce.date().optional(),
				},
				microfinanceSourceText: {
					placeholder: 'WFP',
					label: 'MFI source text',
					zodSchema: z.string().optional(),
				},
				microfinanceSourceHref: {
					placeholder: 'https://www.wfp.org',
					label: 'MFI source URL',
					zodSchema: z.string().optional(),
				},
			},
		},
		mobileMoney: {
			label: 'Mobile money',
			fields: {
				mobileMoneyConditionOverride: {
					label: 'Override automated result (set as met)',
					zodSchema: z.boolean().optional(),
				},
				mobileMoneyProviders: {
					label: 'Mobile money providers',
					placeholder: 'Select mobile money providers',
					zodSchema: z.array(z.string()).optional(),
					options: [],
				},
			},
		},
		mobileNetwork: {
			label: 'Mobile network',
			fields: {
				populationCoverage: {
					placeholder: '85',
					label: 'Population coverage %',
					zodSchema: z.coerce.number().min(0).max(100).optional(),
				},
				networkTechnology: {
					placeholder: '3G',
					label: 'Technology',
					zodSchema: z.nativeEnum(NetworkTechnology).optional(),
					options: Object.entries(NETWORK_TECH_LABELS).map(([value, label]) => ({
						id: value,
						label,
					})),
				},
				networkSourceText: {
					placeholder: 'ITU',
					label: 'Technology source text',
					zodSchema: z.string().optional(),
				},
				networkSourceHref: {
					placeholder: 'https://www.itu.int',
					label: 'Technology source URL',
					zodSchema: z.string().optional(),
				},
			},
		},
		noSanctions: {
			label: 'Sanctions',
			fields: {
				sanctions: {
					label: 'Sanctions',
					placeholder: 'Select sanctions',
					zodSchema: z.array(z.nativeEnum(SanctionRegime)).optional(),
				},
			},
		},
	},
};

export default function CountriesForm({ onSuccess, onError, onCancel, countryId }: CountryFormProps) {
	const [formSchema, setFormSchema] = useState<typeof initialFormSchema>(() => cloneFormSchema(initialFormSchema));
	const [country, setCountry] = useState<CountryPayload>();
	const [isLoading, startTransition] = useTransition();

	const onSubmit = (schema: CountryFormSchema) => {
		startTransition(async () => {
			const result =
				countryId && country
					? await updateCountryAction(buildUpdateCountryInput(schema, country))
					: await createCountryAction(buildCreateCountryInput(schema));
			handleResult(result, {
				onSuccess: () => onSuccess?.(),
				onError: (error) => onError?.(error),
			});
		});
	};

	const onDelete = () => {
		if (!countryId) {
			return;
		}

		startTransition(async () => {
			const result = await deleteCountryAction(countryId);
			handleResult(result, {
				onSuccess: () => onSuccess?.(),
				onError: (error) => onError?.(error),
			});
		});
	};

	useEffect(() => {
		startTransition(async () => {
			try {
				const [countryResult, optionsResult] = await Promise.all([
					countryId ? getCountryAction(countryId) : Promise.resolve(null),
					getRootMobileMoneyProviderOptionsAction(),
				]);

				if (countryId && countryResult?.success) {
					setCountry(countryResult.data);
				}

				setFormSchema(() => {
					const next = cloneFormSchema(initialFormSchema);
					if (optionsResult.success && optionsResult.data.length > 0) {
						next.fields.mobileMoney.fields.mobileMoneyProviders = {
							...next.fields.mobileMoney.fields.mobileMoneyProviders,
							options: optionsResult.data.map((p) => ({ id: p.id, label: p.name })),
						};
					}
					if (countryId && countryResult?.success) {
						next.fields.countrySettings.fields.isoCode.value = countryResult.data.isoCode;
						next.fields.countrySettings.fields.isActive.value = countryResult.data.isActive;
						next.fields.countrySettings.fields.currency.value = countryResult.data.currency;
						next.fields.countrySettings.fields.defaultPayoutAmount.value = countryResult.data.defaultPayoutAmount;
						next.fields.countrySettings.fields.averageMonthlyIncome.value =
							countryResult.data.averageMonthlyIncome ?? undefined;
						next.fields.suitabilityOfCash.fields.cashConditionOverride.value =
							countryResult.data.cashConditionOverride ?? false;
						next.fields.suitabilityOfCash.fields.microfinanceIndex.value = countryResult.data.microfinanceIndex ?? undefined;
						next.fields.suitabilityOfCash.fields.latestSurveyDate.value = countryResult.data.latestSurveyDate ?? undefined;
						next.fields.suitabilityOfCash.fields.microfinanceSourceText.value =
							countryResult.data.microfinanceSourceLink?.text ?? undefined;
						next.fields.suitabilityOfCash.fields.microfinanceSourceHref.value =
							countryResult.data.microfinanceSourceLink?.href ?? undefined;
						next.fields.mobileNetwork.fields.populationCoverage.value = countryResult.data.populationCoverage ?? undefined;
						next.fields.mobileNetwork.fields.networkTechnology.value = countryResult.data.networkTechnology ?? undefined;
						next.fields.mobileNetwork.fields.networkSourceText.value =
							countryResult.data.networkSourceLink?.text ?? undefined;
						next.fields.mobileNetwork.fields.networkSourceHref.value =
							countryResult.data.networkSourceLink?.href ?? undefined;
						next.fields.mobileMoney.fields.mobileMoneyProviders.value =
							countryResult.data.mobileMoneyProviders?.map((p) => p.id) ?? [];
						next.fields.mobileMoney.fields.mobileMoneyConditionOverride.value =
							countryResult.data.mobileMoneyConditionOverride ?? false;
						next.fields.noSanctions.fields.sanctions.value = countryResult.data.sanctions ?? [];
					}

					return next;
				});

				if (countryId && countryResult && !countryResult.success) {
					onError?.(countryResult.error);
				}
			} catch (e) {
				onError?.(e);
			}
		});
	}, [countryId, onError]);

	return (
		<DynamicForm
			formSchema={formSchema}
			isLoading={isLoading}
			onSubmit={onSubmit}
			onCancel={onCancel}
			onDelete={onDelete}
			mode={countryId ? 'edit' : 'add'}
		/>
	);
}
