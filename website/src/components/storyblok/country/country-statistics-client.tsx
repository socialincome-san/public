'use client';

import { CountryFlag } from '@/components/country-flag';
import { skeletonBarClassName } from '@/components/skeletons/skeleton-bar';
import { type CountryCode } from '@/generated/prisma/enums';
import { COUNTRY_CODES } from '@/lib/types/country';
import { getCountryStatisticsAction } from '@/modules/countries/country.actions';
import type {
	CountryStatisticFormat,
	CountryStatisticKey,
	CountryStatisticLabelKey,
} from '@/modules/countries/country.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from '@socialincome/design-system/overlays/command/command';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@socialincome/design-system/overlays/popover/popover';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState, useTransition } from 'react';
import {
	addComparisonCountry,
	buildCountryPickerGroups,
	formatCountryStatisticValue,
	MAX_COMPARISON_COUNTRIES,
	removeComparisonCountry,
	replaceMobileComparisonCountry,
	type CountryOption,
	type CountryStatisticValues,
} from './country-statistics.utils';

export type CountryStatisticsMetricDefinition = {
	key: CountryStatisticKey;
	labelKey: CountryStatisticLabelKey;
	format: CountryStatisticFormat;
};

type Props = {
	programCountryCode: CountryCode;
	programCountryName: string;
	initialComparisonCodes: CountryCode[];
	initialStatsByCode: Partial<Record<CountryCode, CountryStatisticValues>>;
	metrics: CountryStatisticsMetricDefinition[];
	programCountryCodes: CountryCode[];
	donorCountryCodes: CountryCode[];
	locale: string;
};

type CountryHeaderProps = {
	countryCode: CountryCode;
	countryName: string;
	size?: 'sm' | 'default';
};

const CountryHeader = ({ countryCode, countryName, size = 'default' }: CountryHeaderProps) => (
	<div className="flex flex-col items-start gap-3 text-left">
		<CountryFlag country={countryCode} size={size === 'sm' ? 'md' : 'lg'} decorative />
		<div className="space-y-1">
			<p className={cn('text-primary leading-tight font-medium', size === 'sm' ? 'text-base' : 'text-2xl')}>{countryName}</p>
		</div>
	</div>
);

const MobileStatisticRow = ({
	label,
	value,
	loading = false,
	showLabel = true,
}: {
	label: string;
	value: string;
	loading?: boolean;
	showLabel?: boolean;
}) => (
	<div className="flex flex-col gap-0">
		<p className={cn('text-primary text-sm leading-5 font-bold', !showLabel && 'pointer-events-none invisible select-none')}>
			{label}
		</p>
		{loading ? (
			<div className={cn(skeletonBarClassName, 'mt-1 h-4 w-16 rounded-md')} />
		) : (
			<p className="text-primary text-sm leading-5 font-normal">{value}</p>
		)}
	</div>
);

type PickerGroupsProps = {
	groups: ReturnType<typeof buildCountryPickerGroups>;
	selectedOption?: CountryOption | null;
	onSelect: (code: CountryCode) => void;
	searchPlaceholder: string;
	emptyLabel: string;
	whereWeWorkLabel: string;
	whereDonorsLiveLabel: string;
	allCountriesLabel: string;
	showTrailingPlus?: boolean;
};

const CountryPickerCommand = ({
	groups,
	selectedOption = null,
	onSelect,
	searchPlaceholder,
	emptyLabel,
	whereWeWorkLabel,
	whereDonorsLiveLabel,
	allCountriesLabel,
	showTrailingPlus = false,
}: PickerGroupsProps) => (
	<Command>
		<CommandInput placeholder={searchPlaceholder} />
		<CommandList>
			<CommandEmpty>{emptyLabel}</CommandEmpty>

			{selectedOption ? (
				<CommandGroup>
					<CommandItem
						key={`selected-${selectedOption.code}`}
						value={selectedOption.name}
						keywords={[selectedOption.code]}
						onSelect={() => onSelect(selectedOption.code)}
					>
						<CountryFlag country={selectedOption.code} size="sm" decorative />
						<span className="flex-1 truncate">{selectedOption.name}</span>
						<Check className="text-primary size-4 shrink-0" aria-hidden="true" />
					</CommandItem>
				</CommandGroup>
			) : null}

			{groups.whereWeWork.length > 0 ? (
				<CommandGroup heading={whereWeWorkLabel}>
					{groups.whereWeWork.map((option) => (
						<CommandItem
							key={option.code}
							value={option.name}
							keywords={[option.code]}
							onSelect={() => onSelect(option.code)}
						>
							<CountryFlag country={option.code} size="sm" decorative />
							<span className="flex-1 truncate">{option.name}</span>
							{showTrailingPlus ? <Plus className="size-4 shrink-0 opacity-50" aria-hidden="true" /> : null}
						</CommandItem>
					))}
				</CommandGroup>
			) : null}

			{groups.whereDonorsLive.length > 0 ? (
				<CommandGroup heading={whereDonorsLiveLabel}>
					{groups.whereDonorsLive.map((option) => (
						<CommandItem
							key={option.code}
							value={option.name}
							keywords={[option.code]}
							onSelect={() => onSelect(option.code)}
						>
							<CountryFlag country={option.code} size="sm" decorative />
							<span className="flex-1 truncate">{option.name}</span>
							{showTrailingPlus ? <Plus className="size-4 shrink-0 opacity-50" aria-hidden="true" /> : null}
						</CommandItem>
					))}
				</CommandGroup>
			) : null}

			{groups.otherCountries.length > 0 ? (
				<CommandGroup heading={allCountriesLabel}>
					{groups.otherCountries.map((option) => (
						<CommandItem
							key={option.code}
							value={option.name}
							keywords={[option.code]}
							onSelect={() => onSelect(option.code)}
						>
							<CountryFlag country={option.code} size="sm" decorative />
							<span className="flex-1 truncate">{option.name}</span>
							{showTrailingPlus ? <Plus className="size-4 shrink-0 opacity-50" aria-hidden="true" /> : null}
						</CommandItem>
					))}
				</CommandGroup>
			) : null}
		</CommandList>
	</Command>
);

export const CountryStatisticsClient = ({
	programCountryCode,
	programCountryName,
	initialComparisonCodes,
	initialStatsByCode,
	metrics,
	programCountryCodes,
	donorCountryCodes,
	locale,
}: Props) => {
	const t = useTranslations('website-common');
	const tCountries = useTranslations('countries');

	const [comparisonCodes, setComparisonCodes] = useState<CountryCode[]>(initialComparisonCodes);
	const [statsByCode, setStatsByCode] = useState<Partial<Record<CountryCode, CountryStatisticValues>>>(initialStatsByCode);
	const [loadingCode, setLoadingCode] = useState<CountryCode | null>(null);
	const [failedCode, setFailedCode] = useState<CountryCode | null>(null);
	const [desktopPickerOpen, setDesktopPickerOpen] = useState(false);
	const [mobilePickerOpen, setMobilePickerOpen] = useState(false);
	const [, startTransition] = useTransition();

	const yearsLabel = t('countries-page.statistics.years');
	const noDataLabel = t('countries-page.statistics.no-data');

	const allOptions = useMemo<CountryOption[]>(
		() =>
			COUNTRY_CODES.map((code) => ({
				code,
				name: code === programCountryCode ? programCountryName : tCountries(code),
			})).sort((left, right) => left.name.localeCompare(right.name, locale)),
		[locale, programCountryCode, programCountryName, tCountries],
	);

	const countryNameByCode = useMemo(
		() => new Map<CountryCode, string>(allOptions.map((option) => [option.code, option.name])),
		[allOptions],
	);

	const getDisplayCountryName = (code: CountryCode): string =>
		code === programCountryCode ? programCountryName : (countryNameByCode.get(code) ?? tCountries(code));

	const desktopPickerGroups = useMemo(
		() =>
			buildCountryPickerGroups({
				allOptions,
				excludedCodes: [programCountryCode, ...comparisonCodes],
				programCountryCodes,
				donorCountryCodes,
			}),
		[allOptions, comparisonCodes, donorCountryCodes, programCountryCode, programCountryCodes],
	);

	const mobileComparisonCode = comparisonCodes[0] ?? null;

	const mobilePickerGroups = useMemo(
		() =>
			buildCountryPickerGroups({
				allOptions,
				excludedCodes: mobileComparisonCode ? [programCountryCode, mobileComparisonCode] : [programCountryCode],
				programCountryCodes,
				donorCountryCodes,
			}),
		[allOptions, donorCountryCodes, mobileComparisonCode, programCountryCode, programCountryCodes],
	);

	const ensureCountryStatistics = (code: CountryCode) => {
		if (statsByCode[code]) {
			return;
		}
		setFailedCode((previous) => (previous === code ? null : previous));
		setLoadingCode(code);

		startTransition(async () => {
			const result = await getCountryStatisticsAction({ countryCode: code });
			setLoadingCode((current) => (current === code ? null : current));
			if (!result.success) {
				setFailedCode(code);

				return;
			}

			const nextValues: CountryStatisticValues = {
				population: null,
				growthRate: null,
				literacyRate: null,
				povertyLevel: null,
				lifeExpectancy: null,
			};
			for (const entry of result.data) {
				nextValues[entry.key] = entry.value;
			}

			setStatsByCode((previous) => ({
				...previous,
				[code]: nextValues,
			}));
		});
	};

	const handleDesktopAddCountry = (code: CountryCode) => {
		setDesktopPickerOpen(false);
		setComparisonCodes((previous) => addComparisonCountry(previous, code, programCountryCode));
		ensureCountryStatistics(code);
	};

	const handleDesktopRemoveCountry = (code: CountryCode) => {
		setComparisonCodes((previous) => removeComparisonCountry(previous, code));
	};

	const handleMobileSelectCountry = (code: CountryCode) => {
		setMobilePickerOpen(false);
		setComparisonCodes((previous) => replaceMobileComparisonCountry(previous, code, programCountryCode));
		ensureCountryStatistics(code);
	};

	const canAddMoreOnDesktop = comparisonCodes.length < MAX_COMPARISON_COUNTRIES;
	const programValues = statsByCode[programCountryCode];

	const formatValueForCountry = (code: CountryCode, key: CountryStatisticKey, format: CountryStatisticFormat): string => {
		if (failedCode === code && !statsByCode[code]) {
			return noDataLabel;
		}
		const values = statsByCode[code];

		return formatCountryStatisticValue(values ? values[key] : null, format, locale, yearsLabel, noDataLabel);
	};

	const mobileSelectedOption: CountryOption | null = mobileComparisonCode
		? { code: mobileComparisonCode, name: getDisplayCountryName(mobileComparisonCode) }
		: null;

	return (
		<BlockWrapper>
			<section className="mx-auto max-w-4xl">
				<div className="flex flex-col items-center gap-6">
					<h2 className="text-primary text-center text-4xl leading-tight font-bold">
						{t('countries-page.statistics.title')}
					</h2>

					{/* Mobile: 2 columns max — change second country via bottom sheet, or add box on self-comparison */}
					<div className="flex w-full flex-col gap-3 lg:hidden">
						<div className="border-border bg-background shadow-card w-full overflow-hidden rounded-xl border">
							<div className="grid grid-cols-2 items-stretch">
								<div className="bg-background px-6 py-6">
									<CountryHeader countryCode={programCountryCode} countryName={programCountryName} size="sm" />
									<div className="mt-8 flex flex-col gap-7">
										{metrics.map((metric) => (
											<MobileStatisticRow
												key={metric.key}
												label={t(metric.labelKey)}
												value={formatCountryStatisticValue(
													programValues ? programValues[metric.key] : null,
													metric.format,
													locale,
													yearsLabel,
													noDataLabel,
												)}
											/>
										))}
									</div>
								</div>

								{mobileComparisonCode ? (
									<div className="bg-background border-border border-l px-6 py-6">
										<button
											type="button"
											onClick={() => setMobilePickerOpen(true)}
											aria-haspopup="dialog"
											aria-expanded={mobilePickerOpen}
											aria-label={t('countries-page.statistics.mobile-change-country-aria', {
												country: getDisplayCountryName(mobileComparisonCode),
											})}
											className="focus-visible:ring-ring flex w-full flex-col items-start gap-3 rounded-md text-left focus-visible:ring-2 focus-visible:outline-none"
										>
											<CountryFlag country={mobileComparisonCode} size="md" decorative />
											<span className="text-primary inline-flex items-center gap-1 text-base leading-tight font-medium underline underline-offset-4">
												<span>{getDisplayCountryName(mobileComparisonCode)}</span>
												<ChevronDown className="size-4 shrink-0" aria-hidden="true" />
											</span>
										</button>
										<div className="mt-8 flex flex-col gap-7">
											{metrics.map((metric) => (
												<MobileStatisticRow
													key={metric.key}
													label={t(metric.labelKey)}
													value={formatValueForCountry(mobileComparisonCode, metric.key, metric.format)}
													loading={loadingCode === mobileComparisonCode && !statsByCode[mobileComparisonCode]}
													showLabel={false}
												/>
											))}
										</div>
									</div>
								) : (
									<div className="bg-background border-border flex border-l p-3">
										<button
											type="button"
											onClick={() => setMobilePickerOpen(true)}
											aria-haspopup="dialog"
											aria-expanded={mobilePickerOpen}
											className="border-border bg-background hover:bg-accent/50 focus-visible:ring-ring flex w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed px-3 py-6 transition-colors focus-visible:ring-2 focus-visible:outline-none"
										>
											<span
												className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full"
												aria-hidden="true"
											>
												<Plus className="size-4" />
											</span>
											<span className="text-primary text-center text-sm font-medium">
												{t('countries-page.statistics.add-country')}
											</span>
										</button>
									</div>
								)}
							</div>
						</div>

						{mobileComparisonCode ? (
							<p className="text-muted-foreground text-center text-xs">{t('countries-page.statistics.mobile-tap-hint')}</p>
						) : null}

						<Dialog open={mobilePickerOpen} onOpenChange={setMobilePickerOpen}>
							<DialogContent closeLabel={t('countries-page.statistics.close-picker-aria')}>
								<DialogHeader>
									<DialogTitle>
										{t('countries-page.statistics.mobile-picker-title', { country: programCountryName })}
									</DialogTitle>
									<DialogDescription visuallyHidden>{t('countries-page.statistics.search-placeholder')}</DialogDescription>
								</DialogHeader>
								<DialogBody>
									<CountryPickerCommand
										groups={mobilePickerGroups}
										selectedOption={mobileSelectedOption}
										onSelect={handleMobileSelectCountry}
										searchPlaceholder={t('countries-page.statistics.search-placeholder')}
										emptyLabel={t('countries-page.statistics.empty-search')}
										whereWeWorkLabel={t('countries-page.statistics.group-where-we-work')}
										whereDonorsLiveLabel={t('countries-page.statistics.group-where-donors-live')}
										allCountriesLabel={t('countries-page.statistics.group-all-countries')}
									/>
								</DialogBody>
							</DialogContent>
						</Dialog>
					</div>

					{/* Desktop: 1 to 3 country columns with fixed-width Add a country box */}
					<div className="hidden w-full flex-col items-center gap-3 lg:flex">
						<div className="border-border bg-background shadow-card mx-auto w-fit max-w-full overflow-hidden rounded-xl border">
							<div className="bg-accent flex items-stretch">
								<div className="bg-accent w-56 shrink-0 p-8">
									<div className="pointer-events-none invisible select-none" aria-hidden="true">
										<CountryHeader countryCode={programCountryCode} countryName={programCountryName} />
									</div>
									<div className="mt-8 flex flex-col gap-4">
										{metrics.map((metric) => (
											<p key={metric.key} className="text-primary text-base leading-6 font-bold">
												{t(metric.labelKey)}
											</p>
										))}
									</div>
								</div>

								<div className="bg-background border-border flex items-stretch rounded-l-xl border-l">
									<div
										className={cn(
											'bg-background w-52 shrink-0 p-8',
											(comparisonCodes.length > 0 || canAddMoreOnDesktop) && 'border-border border-r',
										)}
									>
										<CountryHeader countryCode={programCountryCode} countryName={programCountryName} />
										<div className="mt-8 flex flex-col gap-4">
											{metrics.map((metric) => (
												<p key={metric.key} className="text-primary text-base leading-6 font-normal">
													{formatCountryStatisticValue(
														programValues ? programValues[metric.key] : null,
														metric.format,
														locale,
														yearsLabel,
														noDataLabel,
													)}
												</p>
											))}
										</div>
									</div>

									{comparisonCodes.map((code, index) => {
										const comparisonName = getDisplayCountryName(code);
										const isLastColumn = index === comparisonCodes.length - 1;
										const showRightDivider = !isLastColumn || canAddMoreOnDesktop;
										const isLoading = loadingCode === code && !statsByCode[code];

										return (
											<div
												key={code}
												className={cn(
													'bg-background relative w-52 shrink-0 p-8',
													showRightDivider && 'border-border border-r',
												)}
											>
												<div className="absolute top-4 right-4">
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														aria-label={t('countries-page.statistics.remove-country-aria', {
															country: comparisonName,
														})}
														onClick={() => handleDesktopRemoveCountry(code)}
													>
														<X aria-hidden="true" />
													</Button>
												</div>
												<CountryHeader countryCode={code} countryName={comparisonName} />
												<div className="mt-8 flex flex-col gap-4">
													{metrics.map((metric) =>
														isLoading ? (
															<div key={metric.key} className={cn(skeletonBarClassName, 'my-0.5 h-5 w-24 rounded-md')} />
														) : (
															<p key={metric.key} className="text-primary text-base leading-6 font-normal">
																{formatValueForCountry(code, metric.key, metric.format)}
															</p>
														),
													)}
												</div>
											</div>
										);
									})}

									{canAddMoreOnDesktop ? (
										<div className="bg-background flex w-48 shrink-0 items-stretch p-5">
											<Popover open={desktopPickerOpen} onOpenChange={setDesktopPickerOpen}>
												<PopoverTrigger asChild>
													<button
														type="button"
														aria-haspopup="dialog"
														aria-expanded={desktopPickerOpen}
														className="border-border bg-background hover:bg-accent/50 focus-visible:ring-ring flex w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-6 transition-colors focus-visible:ring-2 focus-visible:outline-none"
													>
														<span
															className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full"
															aria-hidden="true"
														>
															<Plus className="size-4" />
														</span>
														<span className="text-primary text-sm font-medium">
															{t('countries-page.statistics.add-country')}
														</span>
													</button>
												</PopoverTrigger>
												<PopoverContent align="end" side="bottom" sideOffset={8} variant="picker" maxWidth="min(20rem,85vw)">
													<div className="border-border border-b px-3 py-2.5">
														<p className="text-primary text-sm font-medium">{t('countries-page.statistics.add-country')}</p>
													</div>
													<CountryPickerCommand
														groups={desktopPickerGroups}
														onSelect={handleDesktopAddCountry}
														searchPlaceholder={t('countries-page.statistics.search-placeholder')}
														emptyLabel={t('countries-page.statistics.empty-search')}
														whereWeWorkLabel={t('countries-page.statistics.group-where-we-work')}
														whereDonorsLiveLabel={t('countries-page.statistics.group-where-donors-live')}
														allCountriesLabel={t('countries-page.statistics.group-all-countries')}
														showTrailingPlus
													/>
												</PopoverContent>
											</Popover>
										</div>
									) : null}
								</div>
							</div>
						</div>

						{!canAddMoreOnDesktop ? (
							<p className="text-muted-foreground text-center text-xs">
								{t('countries-page.statistics.max-countries-hint')}
							</p>
						) : null}
					</div>
				</div>
			</section>
		</BlockWrapper>
	);
};
