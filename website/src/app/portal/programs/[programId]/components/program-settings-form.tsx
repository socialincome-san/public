'use client';

import DynamicForm, { FormField } from '@/components/dynamic-form/dynamic-form';
import { cloneFormSchema, getZodEnum } from '@/components/dynamic-form/helper';
import { PayoutInterval, Profile } from '@/generated/prisma/enums';
import { handleResult } from '@/lib/result-client';
import { getCountryNameByCode } from '@/lib/types/country';
import { SLUG_REGEX } from '@/lib/utils/regex';
import { getProgramCountryFeasibilityAction } from '@/modules/countries/country.actions';
import { getFocusOptionsAction } from '@/modules/focuses/focus.actions';
import {
	deleteProgramAction,
	getProgramOrganizationOptionsAction,
	getProgramSettingsAction,
	updateProgramSettingsAction,
} from '@/modules/programs/program.actions';
import type { ProgramSettingsPayload } from '@/modules/programs/program.types';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import z from 'zod';
import { buildUpdateProgramSettingsInput } from './program-settings-form-helper';

type ProgramSettingsFormProps = {
	programId: string;
	readOnly: boolean;
	onSuccess?: () => void;
	onCancel?: () => void;
	onError?: (error?: unknown) => void;
};

type ProgramSettingsFormSchema = {
	label: string;
	fields: {
		id: FormField;
		name: FormField;
		slug: FormField;
		country: FormField;
		coveredByReserves: FormField;
		isConcluded: FormField;
		hideDonationForm: FormField;
		programDurationInMonths: FormField;
		payoutPerInterval: FormField;
		payoutInterval: FormField;
		targetFocuses: FormField;
		targetProfiles: FormField;
		ownerOrganizations: FormField;
		operatorOrganizations: FormField;
	};
};

const initialFormSchema: ProgramSettingsFormSchema = {
	label: 'Program settings',
	fields: {
		id: {
			label: 'Id',
			placeholder: '-',
			zodSchema: z.string().optional(),
			disabled: true,
		},
		name: {
			label: 'Name',
			placeholder: 'Program name',
			zodSchema: z.string().trim().min(2, 'Program name must be at least 2 characters.'),
		},
		slug: {
			label: 'Slug (URL Identifier)',
			placeholder: 'program-slug',
			zodSchema: z.string().trim().min(1, 'Slug is required.').regex(SLUG_REGEX, 'Invalid slug format.'),
		},
		country: {
			label: 'Country (currency)',
			placeholder: 'Select country',
			useCombobox: true,
			zodSchema: z.string().optional(),
			options: [],
		},
		coveredByReserves: {
			label: 'Covered by reserves',
			zodSchema: z.boolean().optional(),
		},
		isConcluded: {
			label: 'Concluded',
			zodSchema: z.boolean().optional(),
		},
		hideDonationForm: {
			label: 'Hide Donation Form',
			zodSchema: z.boolean().optional(),
		},
		programDurationInMonths: {
			label: 'Program duration in months',
			placeholder: '12',
			zodSchema: z.coerce.number().int().min(1),
		},
		payoutPerInterval: {
			label: 'Payout per interval',
			placeholder: '50',
			zodSchema: z.coerce.number().positive(),
		},
		payoutInterval: {
			label: 'Payout interval',
			placeholder: 'Select interval',
			zodSchema: z.nativeEnum(PayoutInterval),
			options: [
				{ id: PayoutInterval.monthly, label: 'Monthly' },
				{ id: PayoutInterval.quarterly, label: 'Quarterly' },
				{ id: PayoutInterval.yearly, label: 'Yearly' },
			],
		},
		targetFocuses: {
			label: 'Target focuses',
			placeholder: 'Select focuses',
			zodSchema: z.array(z.string().trim().min(1)).optional(),
			options: [],
		},
		targetProfiles: {
			label: 'Target profiles',
			placeholder: 'Select profiles',
			zodSchema: z.array(z.nativeEnum(Profile)).optional(),
			options: Object.values(Profile).map((profile) => ({
				id: profile,
				label: profile.replaceAll('_', ' '),
			})),
		},
		ownerOrganizations: {
			label: 'Owner organizations (readonly)',
			placeholder: 'Select owner organizations',
			zodSchema: z.array(z.string()).optional(),
			options: [],
		},
		operatorOrganizations: {
			label: 'Operator organizations (read/write)',
			placeholder: 'Select operator organizations',
			zodSchema: z.array(z.string()).min(1, 'At least one operator organization is required.'),
			options: [],
		},
	},
};

type CountryOption = {
	id: string;
	label: string;
};

type OrganizationOption = {
	id: string;
	label: string;
};

const fillFormSchema = (
	formSchema: ProgramSettingsFormSchema,
	settings: ProgramSettingsPayload,
	countryOptions: CountryOption[],
	organizationOptions: OrganizationOption[],
	focusOptions: { id: string; label: string }[],
	readOnly: boolean,
): ProgramSettingsFormSchema => {
	const nextSchema: ProgramSettingsFormSchema = {
		...formSchema,
		fields: {
			id: { ...formSchema.fields.id },
			name: { ...formSchema.fields.name },
			slug: { ...formSchema.fields.slug },
			country: { ...formSchema.fields.country },
			coveredByReserves: { ...formSchema.fields.coveredByReserves },
			isConcluded: { ...formSchema.fields.isConcluded },
			hideDonationForm: { ...formSchema.fields.hideDonationForm },
			programDurationInMonths: { ...formSchema.fields.programDurationInMonths },
			payoutPerInterval: { ...formSchema.fields.payoutPerInterval },
			payoutInterval: { ...formSchema.fields.payoutInterval },
			targetFocuses: { ...formSchema.fields.targetFocuses },
			targetProfiles: { ...formSchema.fields.targetProfiles },
			ownerOrganizations: { ...formSchema.fields.ownerOrganizations },
			operatorOrganizations: { ...formSchema.fields.operatorOrganizations },
		},
	};
	const readOnlyFields = readOnly || !settings.canEdit;
	const countryEnum = getZodEnum(countryOptions);

	nextSchema.fields.id.value = settings.id;
	nextSchema.fields.id.disabled = true;
	nextSchema.fields.name.value = settings.name;
	nextSchema.fields.slug.value = settings.slug;
	nextSchema.fields.country.value = settings.countryId;
	nextSchema.fields.coveredByReserves.value = settings.coveredByReserves;
	nextSchema.fields.isConcluded.value = settings.isConcluded;
	nextSchema.fields.hideDonationForm.value = settings.hideDonationForm;
	nextSchema.fields.country.options = countryOptions;
	nextSchema.fields.country.zodSchema =
		countryOptions.length > 0 ? z.nativeEnum(countryEnum) : z.string().trim().min(1, 'Country is required.');
	nextSchema.fields.programDurationInMonths.value = settings.programDurationInMonths;
	nextSchema.fields.payoutPerInterval.value = settings.payoutPerInterval;
	nextSchema.fields.payoutInterval.value = settings.payoutInterval;
	nextSchema.fields.targetFocuses.value = settings.targetFocuses;
	nextSchema.fields.targetFocuses.options = focusOptions;
	nextSchema.fields.targetProfiles.value = settings.targetProfiles;
	nextSchema.fields.ownerOrganizations.options = organizationOptions;
	nextSchema.fields.ownerOrganizations.value = settings.ownerOrganizationIds;
	nextSchema.fields.operatorOrganizations.options = organizationOptions;
	nextSchema.fields.operatorOrganizations.value = settings.operatorOrganizationIds;

	nextSchema.fields.name.disabled = readOnlyFields;
	nextSchema.fields.slug.disabled = readOnlyFields;
	nextSchema.fields.country.disabled = readOnlyFields;
	nextSchema.fields.coveredByReserves.disabled = readOnlyFields;
	nextSchema.fields.isConcluded.disabled = readOnlyFields;
	nextSchema.fields.hideDonationForm.disabled = readOnlyFields;
	nextSchema.fields.programDurationInMonths.disabled = readOnlyFields;
	nextSchema.fields.payoutPerInterval.disabled = readOnlyFields;
	nextSchema.fields.payoutInterval.disabled = readOnlyFields;
	nextSchema.fields.targetFocuses.disabled = readOnlyFields;
	nextSchema.fields.targetProfiles.disabled = readOnlyFields;
	nextSchema.fields.ownerOrganizations.disabled = readOnlyFields;
	nextSchema.fields.operatorOrganizations.disabled = readOnlyFields;

	return nextSchema;
};

export const ProgramSettingsForm = ({ programId, readOnly, onSuccess, onCancel, onError }: ProgramSettingsFormProps) => {
	const router = useRouter();
	const [isLoading, startTransition] = useTransition();
	const [formSchema, setFormSchema] = useState<ProgramSettingsFormSchema>(() => cloneFormSchema(initialFormSchema));
	const [loadedSettings, setLoadedSettings] = useState<ProgramSettingsPayload | null>(null);

	const onSubmit = (schema: ProgramSettingsFormSchema) => {
		if (loadedSettings?.id !== programId) {
			onError?.('Program is still loading. Please try again.');

			return;
		}
		if (readOnly || loadedSettings?.canEdit === false) {
			onSuccess?.();

			return;
		}

		startTransition(async () => {
			const updateInput = buildUpdateProgramSettingsInput(programId, schema);
			const result = await updateProgramSettingsAction(updateInput);

			handleResult(result, {
				onSuccess: () => onSuccess?.(),
				onError: (error) => onError?.(error),
			});
		});
	};

	const onDelete = () => {
		if (readOnly) {
			return;
		}
		startTransition(async () => {
			const result = await deleteProgramAction(programId);
			handleResult(result, {
				onSuccess: () => {
					onSuccess?.();
					router.push('/portal');
				},
				onError: (error) => onError?.(error),
			});
		});
	};

	useEffect(() => {
		if (!programId) {
			return;
		}
		startTransition(async () => {
			const [settingsResult, countryOptionsResult, organizationOptionsResult, focusOptionsResult] = await Promise.all([
				getProgramSettingsAction(programId),
				getProgramCountryFeasibilityAction(),
				getProgramOrganizationOptionsAction(programId),
				getFocusOptionsAction(),
			]);

			handleResult(settingsResult, {
				onSuccess: (settings) => {
					setLoadedSettings(settings);
					setFormSchema((previousSchema) => {
						const options: CountryOption[] = countryOptionsResult.success
							? countryOptionsResult.data.rows.map((row) => ({
									id: row.id,
									label: `${getCountryNameByCode(row.country.isoCode)} (${row.country.currency})`,
								}))
							: [];
						const organizationOptions: OrganizationOption[] = organizationOptionsResult.success
							? organizationOptionsResult.data.map((organization) => ({
									id: organization.id,
									label: organization.name,
								}))
							: [];
						const focusOptions = focusOptionsResult.success
							? focusOptionsResult.data.map((focus) => ({
									id: focus.id,
									label: focus.name,
								}))
							: [];

						return fillFormSchema(previousSchema, settings, options, organizationOptions, focusOptions, readOnly);
					});
				},
				onError: (error) => onError?.(error),
			});
		});
	}, [programId, readOnly, onError]);

	return (
		<DynamicForm
			formSchema={formSchema}
			isLoading={isLoading}
			onSubmit={onSubmit}
			onCancel={onCancel}
			onDelete={onDelete}
			mode={readOnly || loadedSettings?.canEdit === false ? 'readonly' : 'edit'}
		/>
	);
};
