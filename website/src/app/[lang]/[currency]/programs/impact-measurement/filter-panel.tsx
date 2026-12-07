'use client';

import { useFilterParams } from '@/components/filters/use-filter-params';
import { Button } from '@socialincome/design-system/actions/button/button';
import { FilterTrigger } from '@socialincome/design-system/actions/filter-trigger/filter-trigger';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { Label } from '@socialincome/design-system/forms/label/label';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from '@socialincome/design-system/overlays/dropdown-menu/dropdown-menu';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useSyncExternalStore } from 'react';

export type FilterPanelFilter = {
	/** Query key in the URL */
	key: string;
	/** Name of the filter, e.g. "Country"; shown on the chip of a selected option */
	label: string;
	options: { value: string; label: string }[];
	allLabel: string;
};

type FilterPanelProps = {
	filters: FilterPanelFilter[];
	defaultOpen?: boolean;
};

// Below this width Dialog renders as a bottom sheet
const SHEET_QUERY = '(width < 40rem)';

const subscribeToSheetQuery = (onChange: () => void) => {
	const query = window.matchMedia(SHEET_QUERY);
	query.addEventListener('change', onChange);

	return () => query.removeEventListener('change', onChange);
};

export const FilterPanel = ({ filters, defaultOpen }: FilterPanelProps) => {
	const t = useTranslations('website-survey');
	const panelId = useId();
	const isSheet = useSyncExternalStore(
		subscribeToSheetQuery,
		() => window.matchMedia(SHEET_QUERY).matches,
		() => null,
	);
	const { selected, isOpen, isPending, toggleFilter, removeFilter, clearAll, setOpen } = useFilterParams({
		keys: filters.map((filter) => filter.key),
		defaultOpen,
	});
	// A shared link with the panel open must not greet phone visitors with a sheet over the page
	const [openedHere, setOpenedHere] = useState(false);
	const isSheetOpen = isOpen && isSheet === true && openedHere;
	const isExpanded = isSheet ? isSheetOpen : isOpen;
	const setPanelOpen = (open: boolean) => {
		setOpenedHere(open);
		setOpen(open);
	};
	const selectedOptionsByKey = new Map(
		filters.map((filter) => [filter.key, filter.options.filter((option) => selected[filter.key]?.includes(option.value))]),
	);
	// Counts raw values, so a filter whose value matches no option (e.g. a program that no longer exists) can still be reset
	const activeFilterCount = filters.filter((filter) => selected[filter.key]?.length).length;

	const filterGrid = (
		<div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
			{filters.map((filter) => {
				const selectedOptions = selectedOptionsByKey.get(filter.key) ?? [];
				const firstSelected = selectedOptions.at(0);
				const labelId = `${panelId}-${filter.key}-label`;
				const triggerId = `${panelId}-${filter.key}`;

				return (
					<div key={filter.key} className="flex min-w-0 flex-col gap-2">
						<Label id={labelId} htmlFor={triggerId}>
							{filter.label}
						</Label>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<FilterTrigger
									id={triggerId}
									variant="field"
									active={selectedOptions.length > 0}
									aria-labelledby={`${labelId} ${triggerId}`}
									disabled={filter.options.length === 0}
								>
									{firstSelected
										? `${firstSelected.label}${selectedOptions.length > 1 ? ` +${selectedOptions.length - 1}` : ''}`
										: filter.allLabel}
								</FilterTrigger>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="start">
								<DropdownMenuCheckboxItem
									checked={selectedOptions.length === 0}
									onCheckedChange={() => removeFilter(filter.key)}
								>
									{filter.allLabel}
								</DropdownMenuCheckboxItem>
								{filter.options.map((option) => (
									<DropdownMenuCheckboxItem
										key={option.value}
										checked={selectedOptions.includes(option)}
										onCheckedChange={() => toggleFilter(filter.key, option.value)}
										// Keeps the menu open, so several options can be ticked in one go
										onSelect={(event) => event.preventDefault()}
									>
										{option.label}
									</DropdownMenuCheckboxItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				);
			})}
		</div>
	);
	const resetButton = (
		<Button type="button" variant="link" size="inline" disabled={activeFilterCount === 0} onClick={clearAll}>
			{t('survey.impactMeasurement.filters.reset')}
		</Button>
	);
	const doneButton = (
		<Button type="button" onClick={() => setPanelOpen(false)}>
			{t('survey.impactMeasurement.filters.done')}
		</Button>
	);

	return (
		<div className="flex flex-col gap-4" aria-busy={isPending}>
			<div className="flex min-h-10 flex-wrap items-center justify-end gap-2">
				{filters.flatMap((filter) =>
					(selectedOptionsByKey.get(filter.key) ?? []).map((option) => (
						<Button
							key={`${filter.key}-${option.value}`}
							type="button"
							variant="outline"
							size="md"
							aria-label={t('survey.impactMeasurement.filters.remove', { label: `${filter.label}: ${option.label}` })}
							onClick={(event) => {
								// The chip disappears, so focus moves on to the next chip or, after the last one, the toggle
								const next = event.currentTarget.nextElementSibling;
								(next instanceof HTMLButtonElement ? next : next?.querySelector('button'))?.focus();
								toggleFilter(filter.key, option.value);
							}}
						>
							{filter.label}: {option.label}
							<X aria-hidden />
						</Button>
					)),
				)}
				<div>
					<FilterTrigger
						active={activeFilterCount > 0}
						aria-expanded={isExpanded}
						aria-controls={panelId}
						onClick={() => setPanelOpen(!isExpanded)}
					>
						{t('survey.impactMeasurement.filters.toggle', { count: activeFilterCount })}
					</FilterTrigger>
				</div>
			</div>
			{/* Until the width is known the card is only hidden on phones, so they never see it before the sheet */}
			{isOpen && !isSheet ? (
				<div id={panelId} className="hidden sm:block">
					<Card padding="compact" elevation="soft">
						{filterGrid}
						<div className="border-border mt-5 flex items-center justify-between gap-4 border-t pt-5">
							{resetButton}
							{doneButton}
						</div>
					</Card>
				</div>
			) : null}
			<Dialog open={isSheetOpen} onOpenChange={setPanelOpen}>
				<DialogContent id={panelId} hideCloseButton>
					<DialogHeader>
						<DialogTitle>{t('survey.impactMeasurement.filters.toggle', { count: 0 })}</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<div className="pb-6">{filterGrid}</div>
					</DialogBody>
					<DialogFooter>
						{resetButton}
						{doneButton}
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
};
