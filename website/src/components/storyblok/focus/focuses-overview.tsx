import type { AnySearchParams } from '@/app/page-props';
import { FilterDropdown } from '@/components/filters/filter-dropdown';
import { getSearchQuery } from '@/components/filters/filter-query';
import { OverviewFilterBar } from '@/components/filters/overview-filter-bar';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsiteBasePath } from '@/lib/i18n/utils';
import { getPublicFocusStatsBySlugsAction } from '@/modules/focuses/focus.actions';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { getTranslations } from 'next-intl/server';
import { FocusDetailCard } from './focus-detail-card';
import type { FocusStory } from './focus.types';
import { getFocusSlug, getFocusTitle } from './focus.utils';
import { COUNTRY_QUERY_KEY, SDG_QUERY_KEY } from './focuses-overview-query';
import {
	focusMatchesCountryQuery,
	focusMatchesSdgQuery,
	focusMatchesSearchQuery,
	getCountryFilterOptions,
	getCountryQuery,
	getSdgFilterOptions,
	getSdgQuery,
	sortFocusesByCandidatesCountDesc,
} from './focuses-overview.server';

type Props = {
	focuses: FocusStory[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
	showFilters?: boolean;
};

export const FocusesOverview = async ({ focuses, lang, currency, searchParams, showFilters }: Props) => {
	const focusSlugs = focuses.map((focus) => getFocusSlug(focus));
	const [t, tSdg, tCountries, statsResult, resolvedSearchParams] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('website-sdg'),
		getTranslations('countries'),
		getPublicFocusStatsBySlugsAction(focusSlugs),
		searchParams,
	]);
	const statsBySlug = statsResult.success ? statsResult.data : {};
	const hasStatsError = !statsResult.success;
	const searchQuery = getSearchQuery(resolvedSearchParams);
	const countryQuery = getCountryQuery(resolvedSearchParams);
	const sdgQuery = getSdgQuery(resolvedSearchParams);
	const countryOptions = getCountryFilterOptions(focuses, statsBySlug, tCountries, lang);
	const sdgOptions = getSdgFilterOptions(focuses, {
		getLabel: (goal) => tSdg('label', { goal, title: tSdg(`goals.${goal}.title`) }),
		getShortLabel: (goal) => tSdg('short', { goal }),
	});
	const selectedCountryIsoCode = countryOptions.some((option) => option.value === countryQuery) ? countryQuery : undefined;
	const selectedSdg = sdgOptions.some((option) => option.value === sdgQuery) ? sdgQuery : undefined;
	const hasActiveFilters = Boolean(searchQuery) || Boolean(selectedCountryIsoCode) || Boolean(selectedSdg);
	const countryFilteredFocuses = focuses.filter((focus) =>
		focusMatchesCountryQuery(focus, statsBySlug, selectedCountryIsoCode),
	);
	const sdgFilteredFocuses = countryFilteredFocuses.filter((focus) => focusMatchesSdgQuery(focus, selectedSdg));
	const filteredFocuses = searchQuery
		? sdgFilteredFocuses.filter((focus) => focusMatchesSearchQuery(focus, searchQuery))
		: sdgFilteredFocuses;
	const sortedFocuses = sortFocusesByCandidatesCountDesc(filteredFocuses, statsBySlug);

	return (
		<OverviewFilterBar
			filters={
				<>
					<FilterDropdown
						allLabel={t('focuses-page.all-countries', { count: countryOptions.length })}
						options={countryOptions}
						queryKey={COUNTRY_QUERY_KEY}
						selectedValue={selectedCountryIsoCode}
					/>
					<FilterDropdown
						allLabel={t('focuses-page.all-sdgs', { count: sdgOptions.length })}
						options={sdgOptions}
						queryKey={SDG_QUERY_KEY}
						selectedValue={selectedSdg}
					/>
				</>
			}
			totalCount={focuses.length}
			showFilters={showFilters}
			countLabel={t('focuses-page.focus-count', { count: sortedFocuses.length })}
			search={{
				label: t('focuses-page.search-label'),
				placeholder: t('focuses-page.search-placeholder'),
				compactPlaceholder: t('focuses-page.search-placeholder-count', { count: sortedFocuses.length }),
				query: searchQuery,
			}}
		>
			{hasStatsError ? <p className="text-destructive">{t('focuses-page.load-stats-error')}</p> : null}
			<CardGrid emptyMessage={t(hasActiveFilters ? 'focuses-page.no-results' : 'focuses-page.empty')}>
				{sortedFocuses.map((focus) => {
					const focusSlug = getFocusSlug(focus);
					const focusTitle = getFocusTitle(focus.content);
					const stats = statsBySlug[focusSlug] ?? {
						programsCount: 0,
						recipientsInProgramsCount: 0,
						candidatesCount: 0,
						countryIsoCodes: [],
					};

					return (
						<CardGridItem key={focus.uuid}>
							<FocusDetailCard
								href={`${getWebsiteBasePath(lang, currency)}/focuses/${focusSlug}`}
								focusTitle={focusTitle}
								recipientsCount={stats.recipientsInProgramsCount}
								programsCount={stats.programsCount}
								sdgValues={focus.content.sdgs}
								alertVariant={stats.candidatesCount > 0 ? 'confirm' : 'secondary'}
								labels={{
									recipients: t('focuses-page.recipients'),
									programs: t('focuses-page.programs'),
									sdgs: t('focuses-page.sdgs'),
									candidatesReady:
										stats.candidatesCount > 0
											? t('focuses-page.candidates-ready-to-enroll', { count: stats.candidatesCount })
											: t('focuses-page.no-candidates'),
								}}
							/>
						</CardGridItem>
					);
				})}
			</CardGrid>
		</OverviewFilterBar>
	);
};
