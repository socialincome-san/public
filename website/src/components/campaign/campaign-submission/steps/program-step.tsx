'use client';

import { FormControl, FormField, FormItem, FormMessage } from '@socialincome/design-system/forms/form/form';
import { RadioGroup } from '@socialincome/design-system/forms/radio-group/radio-group';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { ProgramCountryFilter, type ProgramCountryFilterOption } from '../program-country-filter';
import { ProgramOptionRow } from '../program-option-row';
import type { ProgramStepProps } from '../types';

type Props = ProgramStepProps;

export const ProgramStep = ({ form, labels, programs, programsLoading, programsError }: Props) => {
	const t = useTranslations('website-common');
	const tCountries = useTranslations('countries');
	const locale = useLocale();
	const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);
	const [expandedProgramId, setExpandedProgramId] = useState<string | null>(null);

	const countryOptions = useMemo((): ProgramCountryFilterOption[] => {
		const countsByCountryId = new Map<string, ProgramCountryFilterOption>();

		for (const program of programs) {
			const existing = countsByCountryId.get(program.countryId);
			if (existing) {
				existing.programCount += 1;
				continue;
			}

			countsByCountryId.set(program.countryId, {
				countryId: program.countryId,
				countryIsoCode: program.countryIsoCode,
				programCount: 1,
			});
		}

		return [...countsByCountryId.values()].sort((left, right) =>
			tCountries(left.countryIsoCode).localeCompare(tCountries(right.countryIsoCode), locale),
		);
	}, [programs, tCountries, locale]);

	const filteredPrograms = useMemo(() => {
		if (!selectedCountryId) {
			return programs;
		}

		return programs.filter((program) => program.countryId === selectedCountryId);
	}, [programs, selectedCountryId]);

	const onCountryChange = (countryId: string | null) => {
		setSelectedCountryId(countryId);
		setExpandedProgramId(null);

		const selectedProgramId = form.getValues('programId');
		if (!selectedProgramId) {
			return;
		}

		const isStillVisible = programs.some(
			(program) => program.id === selectedProgramId && (countryId === null || program.countryId === countryId),
		);

		if (!isStillVisible) {
			form.setValue('programId', '');
			form.clearErrors('programId');
		}
	};

	const onDetailsToggle = (programId: string) => {
		setExpandedProgramId((current) => (current === programId ? null : programId));
	};

	const getRecipientsLabel = (count: number) => t('campaigns-page.submission.recipients-count', { count });

	const statusMessage = programsLoading
		? labels.programsLoading
		: (programsError ?? (programs.length === 0 ? labels.programsEmpty : null));

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			{countryOptions.length > 0 ? (
				<div className="shrink-0 px-6 pt-6">
					<ProgramCountryFilter
						allCountriesLabel={labels.allCountries}
						filterByCountryLabel={labels.filterByCountry}
						options={countryOptions}
						selectedCountryId={selectedCountryId}
						onCountryChange={onCountryChange}
					/>
				</div>
			) : null}
			<FormField
				control={form.control}
				name="programId"
				render={({ field }) => (
					<FormItem layout="fill">
						<div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
							{statusMessage ? (
								<p
									className={`px-6 text-sm ${programsError ? 'text-destructive' : 'text-muted-foreground'}`}
									role={programsError ? 'alert' : 'status'}
								>
									{statusMessage}
								</p>
							) : (
								<FormControl>
									<RadioGroup
										ref={field.ref}
										name={field.name}
										value={field.value || undefined}
										onValueChange={(value) => {
											field.onChange(value);
											form.clearErrors('programId');
										}}
										layout="list"
										aria-label={labels.program}
									>
										{filteredPrograms.map((program) => (
											<ProgramOptionRow
												key={program.id}
												value={program.id}
												name={program.name}
												selected={field.value === program.id}
												recipientsLabel={getRecipientsLabel(program.recipientsCount)}
												detailsLabel={labels.details}
												countryIsoCodes={[program.countryIsoCode]}
												expanded={expandedProgramId === program.id}
												onDetailsToggle={() => onDetailsToggle(program.id)}
												description={program.description}
												imageUrl={program.imageUrl}
												tags={program.tags}
											/>
										))}
									</RadioGroup>
								</FormControl>
							)}
						</div>
						<div className="shrink-0 px-6">
							<FormMessage />
						</div>
					</FormItem>
				)}
			/>
		</div>
	);
};
