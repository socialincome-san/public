'use client';

import { CountryFlag } from '@/components/country-flag';
import { type CountryCode } from '@/generated/prisma/enums';
import { resultFail } from '@/lib/result';
import { handleResult } from '@/lib/result-client';
import { COUNTRY_CODES } from '@/lib/types/country';
import { getCountryStatisticsAction } from '@/modules/countries/country.actions';
import type { CountryStatisticEntry } from '@/modules/countries/country.types';
import {
	ComparisonTable,
	ComparisonTableAddButton,
} from '@socialincome/design-system/data-display/comparison-table/comparison-table';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@socialincome/design-system/overlays/popover/popover';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CountryPickerCommand } from './country-picker-command';
import { CountryStatisticsSection } from './country-statistics-section';
import {
	addComparisonCountry,
	buildCountryPickerGroups,
	formatCountryStatisticValue,
	MAX_COMPARISON_COUNTRIES,
	removeComparisonCountry,
	replaceMobileComparisonCountry,
} from './country-statistics.utils';

type Props = {
	programCountryCode: CountryCode;
	programCountryName: string;
	rows: Pick<CountryStatisticEntry, 'key' | 'labelKey'>[];
	initialComparisonCodes: CountryCode[];
	initialStatistics: Partial<Record<CountryCode, CountryStatisticEntry[]>>;
	programCountryCodes: CountryCode[];
	donorCountryCodes: CountryCode[];
	locale: string;
};

export const CountryStatisticsClient = ({
	programCountryCode,
	programCountryName,
	rows,
	initialComparisonCodes,
	initialStatistics,
	programCountryCodes,
	donorCountryCodes,
	locale,
}: Props) => {
	const t = useTranslations('website-common');
	const tCountries = useTranslations('countries');

	const [comparisonCodes, setComparisonCodes] = useState(initialComparisonCodes);
	const [statistics, setStatistics] = useState(initialStatistics);
	const [desktopPickerOpen, setDesktopPickerOpen] = useState(false);
	const [mobilePickerOpen, setMobilePickerOpen] = useState(false);
	const pendingCodesRef = useRef(new Set<CountryCode>());

	const allOptions = useMemo(
		() =>
			COUNTRY_CODES.map((code) => ({ code, name: tCountries(code) })).sort((left, right) =>
				left.name.localeCompare(right.name, locale),
			),
		[locale, tCountries],
	);

	const buildGroups = (shownCodes: CountryCode[]) =>
		buildCountryPickerGroups({
			allOptions,
			excludedCodes: [programCountryCode, ...shownCodes],
			programCountryCodes,
			donorCountryCodes,
		});

	const loadStatistics = async (code: CountryCode) => {
		if (statistics[code] || pendingCodesRef.current.has(code)) {
			return;
		}
		pendingCodesRef.current.add(code);
		const result = await getCountryStatisticsAction({ countryCode: code }).catch(() =>
			resultFail('Could not load statistics.'),
		);
		pendingCodesRef.current.delete(code);
		handleResult(result, {
			onSuccess: (entries) => setStatistics((previous) => ({ ...previous, [code]: entries })),
			onError: () => {
				setComparisonCodes((previous) => removeComparisonCountry(previous, code));
				toast.error(t('countries-page.statistics.error-loading'));
			},
		});
	};

	const handleAdd = (code: CountryCode) => {
		setDesktopPickerOpen(false);
		setComparisonCodes((previous) => addComparisonCountry(previous, code, programCountryCode));
		void loadStatistics(code);
	};

	const handleMobileSelect = (code: CountryCode) => {
		setMobilePickerOpen(false);
		setComparisonCodes((previous) => replaceMobileComparisonCountry(previous, code, programCountryCode));
		void loadStatistics(code);
	};

	const buildColumn = (code: CountryCode, title: string) => {
		const entries = statistics[code];

		return {
			key: code,
			icon: <CountryFlag country={code} size="md" decorative />,
			title,
			values:
				entries &&
				Object.fromEntries(
					entries.map(({ key, value, format }) => [
						key,
						formatCountryStatisticValue(
							value,
							format,
							locale,
							t('countries-page.statistics.years'),
							t('countries-page.statistics.no-data'),
						),
					]),
				),
		};
	};

	const comparedColumns = comparisonCodes.map((code) => {
		const country = tCountries(code);

		return {
			...buildColumn(code, country),
			remove: {
				label: t('countries-page.statistics.remove-country-aria', { country }),
				onClick: () => setComparisonCodes((previous) => removeComparisonCountry(previous, code)),
			},
			change: {
				label: t('countries-page.statistics.mobile-change-country-aria', { country }),
				onClick: () => setMobilePickerOpen(true),
			},
		};
	});

	const mobileCode = comparisonCodes.at(0);
	const canAdd = comparisonCodes.length < MAX_COMPARISON_COUNTRIES;
	const title = t('countries-page.statistics.title');
	const addLabel = t('countries-page.statistics.add-country');

	return (
		<CountryStatisticsSection title={title}>
			<ComparisonTable
				caption={title}
				rows={rows.map(({ key, labelKey }) => ({ key, label: t(labelKey) }))}
				baseColumn={buildColumn(programCountryCode, programCountryName)}
				comparedColumns={comparedColumns}
				addSlot={
					canAdd && (
						<Popover open={desktopPickerOpen} onOpenChange={setDesktopPickerOpen}>
							<PopoverTrigger asChild>
								<ComparisonTableAddButton>{addLabel}</ComparisonTableAddButton>
							</PopoverTrigger>
							<PopoverContent align="end" sideOffset={8} variant="picker" maxWidth="min(20rem,85vw)" aria-label={addLabel}>
								<CountryPickerCommand groups={buildGroups(comparisonCodes)} onSelect={handleAdd} />
							</PopoverContent>
						</Popover>
					)
				}
				mobileAddSlot={
					<ComparisonTableAddButton aria-haspopup="dialog" onClick={() => setMobilePickerOpen(true)}>
						{addLabel}
					</ComparisonTableAddButton>
				}
				hint={!canAdd && t('countries-page.statistics.max-countries-hint')}
				mobileHint={mobileCode && t('countries-page.statistics.mobile-tap-hint')}
			/>

			<Dialog open={mobilePickerOpen} onOpenChange={setMobilePickerOpen}>
				<DialogContent closeLabel={t('countries-page.statistics.close-picker-aria')}>
					<DialogHeader>
						<DialogTitle>{t('countries-page.statistics.mobile-picker-title', { country: programCountryName })}</DialogTitle>
						<DialogDescription visuallyHidden>{t('countries-page.statistics.search-placeholder')}</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<CountryPickerCommand
							groups={buildGroups(mobileCode ? [mobileCode] : [])}
							selectedOption={mobileCode && { code: mobileCode, name: tCountries(mobileCode) }}
							onSelect={handleMobileSelect}
						/>
					</DialogBody>
				</DialogContent>
			</Dialog>
		</CountryStatisticsSection>
	);
};
