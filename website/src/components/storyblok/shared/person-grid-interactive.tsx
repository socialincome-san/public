'use client';

import { PersonCardGrid } from '@/components/storyblok/shared/person-card-grid';
import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getRoleCode, getRoleLabel, personHasRole } from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import { Button } from '@socialincome/design-system/actions/button/button';
import { FilterTrigger } from '@socialincome/design-system/actions/filter-trigger/filter-trigger';
import { SearchInput } from '@socialincome/design-system/forms/search-input/search-input';
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@socialincome/design-system/overlays/dropdown-menu/dropdown-menu';
import type { ISbStoryData } from '@storyblok/js';
import { ArrowUpDownIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

type SortOption = 'alphabetical' | 'startDate';
type PersonStatus = 'active' | 'inactive';

type Props = {
	persons: ISbStoryData<Person>[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	smallCards: boolean;
	linkToPersonPage: boolean;
	volunteerDurationUntil?: number;
	roleLabels?: Record<string, string>;
	cardLabels?: Record<string, string>;
	showSearch: boolean;
	showSort: boolean;
	showFilterPills: boolean;
};

// Alphabetical sorting goes by first name, falling back to the full name when it's unset.
const getSortableName = (person: ISbStoryData<Person>) => person.content.firstName || person.content.fullName;

const getPersonCountryCode = (person: ISbStoryData<Person>) => {
	const { country } = person.content;

	return typeof country === 'string' || typeof country === 'number' ? String(country) : '';
};

const matchesRole = (person: ISbStoryData<Person>, selectedRoles: string[]) =>
	selectedRoles.length === 0 || personHasRole(person, selectedRoles);

const matchesStatus = (person: ISbStoryData<Person>, selectedStatuses: PersonStatus[]) =>
	selectedStatuses.length === 0 || selectedStatuses.some((status) => status === person.content.volunteerStatus);

const matchesCountry = (person: ISbStoryData<Person>, selectedCountries: string[]) =>
	selectedCountries.length === 0 || selectedCountries.includes(getPersonCountryCode(person));

type FilterDropdownProps<T extends string> = {
	triggerLabel: string;
	items: T[];
	selected: T[];
	onToggle: (value: T) => void;
	onSelectAll: () => void;
	onClearAll: () => void;
	getLabel: (value: T) => string;
	selectAllLabel: string;
	clearAllLabel: string;
};

const FilterDropdown = <T extends string>({
	triggerLabel,
	items,
	selected,
	onToggle,
	onSelectAll,
	onClearAll,
	getLabel,
	selectAllLabel,
	clearAllLabel,
}: FilterDropdownProps<T>) => {
	// Selecting everything is equivalent to no filter, so it isn't highlighted as active.
	const isActive = selected.length > 0 && selected.length !== items.length;

	return (
		<div className="max-w-40 min-w-0 shrink">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<FilterTrigger active={isActive}>{triggerLabel}</FilterTrigger>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start">
					<DropdownMenuItem
						onSelect={(event) => {
							event.preventDefault();

							if (selected.length === 0) {
								onSelectAll();
							} else {
								onClearAll();
							}
						}}
					>
						{selected.length === 0 ? selectAllLabel : clearAllLabel}
					</DropdownMenuItem>
					<DropdownMenuSeparator />
					{items.map((item) => (
						<DropdownMenuCheckboxItem
							key={item}
							checked={selected.includes(item)}
							onCheckedChange={() => onToggle(item)}
							onSelect={(event) => event.preventDefault()}
						>
							{getLabel(item)}
						</DropdownMenuCheckboxItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
};

export const PersonGridInteractive = ({
	persons,
	lang,
	currency,
	smallCards,
	linkToPersonPage,
	volunteerDurationUntil,
	roleLabels,
	cardLabels,
	showSearch,
	showSort,
	showFilterPills,
}: Props) => {
	const t = useTranslations('website-common');
	const tCountries = useTranslations('countries');
	const [searchTerm, setSearchTerm] = useState('');
	const [sortBy, setSortBy] = useState<SortOption>('alphabetical');
	const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
	const [selectedStatuses, setSelectedStatuses] = useState<PersonStatus[]>([]);
	const [selectedCountries, setSelectedCountries] = useState<string[]>([]);

	const roleLabelFor = useCallback((role: string) => getRoleLabel(role, roleLabels), [roleLabels]);
	const countryLabelFor = useCallback(
		(isoCode: string) => {
			const code = toCountryCode(isoCode);

			return code ? tCountries(code) : isoCode;
		},
		[tCountries],
	);

	// Each dimension's available options are scoped to persons matching the OTHER dimensions' current
	// selections (faceted filtering) — otherwise selecting a role would still offer countries that
	// only exist among the people that role just filtered out.
	const roles = useMemo(() => {
		const relevant = persons.filter(
			(person) => matchesStatus(person, selectedStatuses) && matchesCountry(person, selectedCountries),
		);
		const values = relevant.map((person) => getRoleCode(person.content.primaryRole)).filter(Boolean);

		return Array.from(new Set(values)).sort((a, b) => roleLabelFor(a).localeCompare(roleLabelFor(b)));
	}, [persons, selectedStatuses, selectedCountries, roleLabelFor]);

	const statuses = useMemo(() => {
		const relevant = persons.filter(
			(person) => matchesRole(person, selectedRoles) && matchesCountry(person, selectedCountries),
		);
		const values = relevant
			.map((person) => person.content.volunteerStatus)
			.filter((status): status is PersonStatus => status === 'active' || status === 'inactive');

		return Array.from(new Set(values));
	}, [persons, selectedRoles, selectedCountries]);

	const countries = useMemo(() => {
		const relevant = persons.filter(
			(person) => matchesRole(person, selectedRoles) && matchesStatus(person, selectedStatuses),
		);
		const codes = Array.from(new Set(relevant.map(getPersonCountryCode).filter(Boolean)));

		return codes
			.map((code) => ({ code, label: countryLabelFor(code) }))
			.sort((a, b) => a.label.localeCompare(b.label))
			.map((entry) => entry.code);
	}, [persons, selectedRoles, selectedStatuses, countryLabelFor]);

	const toggleRole = (role: string) => {
		setSelectedRoles((current) => (current.includes(role) ? current.filter((value) => value !== role) : [...current, role]));
	};

	const toggleStatus = (status: PersonStatus) => {
		setSelectedStatuses((current) =>
			current.includes(status) ? current.filter((value) => value !== status) : [...current, status],
		);
	};

	const toggleCountry = (country: string) => {
		setSelectedCountries((current) =>
			current.includes(country) ? current.filter((value) => value !== country) : [...current, country],
		);
	};

	const startTimes = useMemo(
		() =>
			new Map(
				persons.map((person) => [
					person.uuid,
					person.content.volunteerSince ? new Date(person.content.volunteerSince).getTime() : Infinity,
				]),
			),
		[persons],
	);

	const filteredPersons = useMemo(() => {
		const search = searchTerm.trim().toLowerCase();

		const filtered = persons.filter((person) => {
			const matchesSearch = !search || person.content.fullName.toLowerCase().includes(search);

			return (
				matchesSearch &&
				matchesRole(person, selectedRoles) &&
				matchesStatus(person, selectedStatuses) &&
				matchesCountry(person, selectedCountries)
			);
		});

		return [...filtered].sort((a, b) => {
			if (sortBy === 'startDate') {
				return (startTimes.get(a.uuid) ?? Infinity) - (startTimes.get(b.uuid) ?? Infinity);
			}

			return getSortableName(a).localeCompare(getSortableName(b));
		});
	}, [persons, searchTerm, selectedRoles, selectedStatuses, selectedCountries, sortBy, startTimes]);

	// "All X (n)" when nothing (or everything) is selected, the item's own label for a single
	// selection, and "n selected" for a partial multi-selection.
	const filterTriggerLabel = <T extends string>(
		selected: T[],
		all: T[],
		allLabel: string,
		getLabel: (value: T) => string,
	) =>
		selected.length === 0 || selected.length === all.length
			? allLabel
			: selected.length === 1
				? getLabel(selected[0])
				: t('person-grid.filter-multiple-selected', { count: selected.length });

	const statusLabelFor = (status: PersonStatus) => t(`person-grid.status-${status}`);
	const roleLabel = filterTriggerLabel(
		selectedRoles,
		roles,
		t('person-grid.filter-all-roles', { count: roles.length }),
		roleLabelFor,
	);
	const statusLabel = filterTriggerLabel(
		selectedStatuses,
		statuses,
		t('person-grid.filter-all-statuses', { count: statuses.length }),
		statusLabelFor,
	);
	const countryLabel = filterTriggerLabel(
		selectedCountries,
		countries,
		t('person-grid.filter-all-countries', { count: countries.length }),
		countryLabelFor,
	);

	// The block's statusFilter is already applied server-side, so a single remaining status leaves
	// nothing to toggle — the dropdown only makes sense when visitors can narrow between them.
	const showStatusFilter = statuses.length > 1;

	const hasToolbar = showFilterPills || showSort || showSearch;
	const hasFilters = showFilterPills && (roles.length > 0 || showStatusFilter || countries.length > 0);

	const sortDropdown = showSort ? (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button type="button" variant="outline" size="icon-lg" aria-label={t('person-grid.sort-aria-label')}>
					<ArrowUpDownIcon className="size-4" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start">
				<DropdownMenuItem onSelect={() => setSortBy('alphabetical')}>{t('person-grid.sort-alphabetical')}</DropdownMenuItem>
				<DropdownMenuItem onSelect={() => setSortBy('startDate')}>{t('person-grid.sort-start-date')}</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	) : null;

	return (
		<div className="space-y-6">
			{hasToolbar ? (
				<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex items-center justify-between gap-2">
						<div className="flex flex-nowrap items-center gap-2">
							{showFilterPills && roles.length > 0 ? (
								<FilterDropdown
									triggerLabel={roleLabel}
									items={roles}
									selected={selectedRoles}
									onToggle={toggleRole}
									onSelectAll={() => setSelectedRoles(roles)}
									onClearAll={() => setSelectedRoles([])}
									getLabel={roleLabelFor}
									selectAllLabel={t('person-grid.filter-select-all')}
									clearAllLabel={t('person-grid.filter-clear-all')}
								/>
							) : null}
							{showFilterPills && showStatusFilter ? (
								<FilterDropdown
									triggerLabel={statusLabel}
									items={statuses}
									selected={selectedStatuses}
									onToggle={toggleStatus}
									onSelectAll={() => setSelectedStatuses(statuses)}
									onClearAll={() => setSelectedStatuses([])}
									getLabel={statusLabelFor}
									selectAllLabel={t('person-grid.filter-select-all')}
									clearAllLabel={t('person-grid.filter-clear-all')}
								/>
							) : null}
							{showFilterPills && countries.length > 0 ? (
								<FilterDropdown
									triggerLabel={countryLabel}
									items={countries}
									selected={selectedCountries}
									onToggle={toggleCountry}
									onSelectAll={() => setSelectedCountries(countries)}
									onClearAll={() => setSelectedCountries([])}
									getLabel={countryLabelFor}
									selectAllLabel={t('person-grid.filter-select-all')}
									clearAllLabel={t('person-grid.filter-clear-all')}
								/>
							) : null}
						</div>
						{/* Below lg, sort sits right-aligned alongside the filters; at lg and up it moves next to search. */}
						{hasFilters ? <div className="lg:hidden">{sortDropdown}</div> : null}
					</div>

					<div className="flex flex-nowrap items-center gap-2">
						{hasFilters ? <div className="hidden lg:block">{sortDropdown}</div> : sortDropdown}
						{showSearch ? (
							<div className="w-full lg:w-64 lg:shrink-0">
								<SearchInput
									aria-label={t('person-grid.search-placeholder')}
									placeholder={t('person-grid.search-placeholder')}
									value={searchTerm}
									onChange={(event) => setSearchTerm(event.target.value)}
								/>
							</div>
						) : null}
					</div>
				</div>
			) : null}

			{filteredPersons.length === 0 ? (
				<p className="text-muted-foreground">{t('person-grid.no-results')}</p>
			) : (
				<PersonCardGrid
					persons={filteredPersons}
					lang={lang}
					currency={currency}
					smallCards={smallCards}
					linkToPersonPage={linkToPersonPage}
					volunteerDurationUntil={volunteerDurationUntil}
					roleLabels={roleLabels}
					cardLabels={cardLabels}
				/>
			)}
		</div>
	);
};
