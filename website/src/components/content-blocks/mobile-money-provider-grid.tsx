import type { AnySearchParams } from '@/app/page-props';
import { blockMargins } from '@/components/content-blocks/block-margins';
import {
	filterMobileMoneyProviders,
	isActiveProvider,
	sortMobileMoneyProviders,
	sortProviderCountries,
	type MobileMoneyProviderGridItem,
	type MobileMoneyProviderSort,
} from '@/components/content-blocks/mobile-money-provider-grid.utils';
import { FilterDropdown } from '@/components/filters/filter-dropdown';
import { getQueryValue, getSearchQuery } from '@/components/filters/filter-query';
import { OverviewFilterBar } from '@/components/filters/overview-filter-bar';
import {
	getProviderCountryCodes,
	getProviderIconSrc,
	getProviderPayoutCountryCodes,
} from '@/components/storyblok/mobile-money-provider/mobile-money-provider.utils';
import type { MobileMoneyProviderGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { createWebsiteMobileMoneyProviderLink } from '@/lib/storyblok/storyblok-utils';
import { getMobileMoneyProvidersAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { OrganizationCard } from '@socialincome/design-system/data-display/organization-card/organization-card';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

const COUNTRY_QUERY_KEY = 'country';
const STATUS_QUERY_KEY = 'status';
const ALL_STATUS = 'all';
const ACTIVE_STATUS = 'active';
const SORT_QUERY_KEY = 'sort';
const DEFAULT_SORT: MobileMoneyProviderSort = 'active';
const SORTS: MobileMoneyProviderSort[] = [DEFAULT_SORT, 'name', 'countries'];

type Props = {
	blok: MobileMoneyProviderGrid;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// The filter bar keeps its filters, sort order and search in the URL
	searchParams?: Promise<AnySearchParams>;
};

const MobileMoneyProvidersOverview = async ({ lang, currency, searchParams }: Omit<Props, 'blok'>) => {
	const [t, tCountries, query, providersResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		searchParams,
		getMobileMoneyProvidersAction(lang),
	]);
	// An empty grid would claim that no country has mobile money
	if (!providersResult.success) {
		return <p className="text-destructive">{t('mobile-money-providers.load-error')}</p>;
	}
	const providers = providersResult.data.map(({ uuid, slug, content }): MobileMoneyProviderGridItem => {
		const payoutCountryCodes = getProviderPayoutCountryCodes(content);

		return {
			id: uuid,
			name: content.title,
			operator: content.operator ?? '',
			logoSrc: getProviderIconSrc(content),
			href: createWebsiteMobileMoneyProviderLink(slug, lang, currency),
			countries: sortProviderCountries(
				getProviderCountryCodes(content).map((code) => ({ code, name: tCountries(code) })),
				payoutCountryCodes,
				lang,
			),
			payoutCountryCodes,
		};
	});
	const countryOptions = [
		...new Map(providers.flatMap(({ countries }) => countries.map((country) => [country.code, country]))).values(),
	]
		.map(({ code, name }) => ({ value: code, label: name }))
		.toSorted((a, b) => a.label.localeCompare(b.label, lang));
	const countryQuery = getQueryValue(query, COUNTRY_QUERY_KEY).toUpperCase();
	// A single country gets no dropdown, so its filter could not be cleared again
	const selectedCountryCode =
		countryOptions.length > 1 && countryOptions.some((option) => option.value === countryQuery) ? countryQuery : undefined;
	const activeOnly = getQueryValue(query, STATUS_QUERY_KEY) === ACTIVE_STATUS;
	const sortQuery = getQueryValue(query, SORT_QUERY_KEY);
	const sort = SORTS.find((value) => value === sortQuery) ?? DEFAULT_SORT;
	const searchQuery = getSearchQuery(query);
	const visibleProviders = sortMobileMoneyProviders(
		filterMobileMoneyProviders(providers, { countryCode: selectedCountryCode, activeOnly, searchQuery }),
		sort,
		lang,
		selectedCountryCode,
	);

	return (
		<OverviewFilterBar
			filters={
				<>
					<FilterDropdown
						options={[
							{ value: ALL_STATUS, label: t('mobile-money-providers.all-providers', { count: providers.length }) },
							{
								value: ACTIVE_STATUS,
								label: t('mobile-money-providers.active-filter', {
									count: providers.filter((provider) => isActiveProvider(provider)).length,
								}),
							},
						]}
						queryKey={STATUS_QUERY_KEY}
						selectedValue={activeOnly ? ACTIVE_STATUS : ALL_STATUS}
						clearValue={ALL_STATUS}
					/>
					<FilterDropdown
						allLabel={t('mobile-money-providers.all-countries', { count: countryOptions.length })}
						options={countryOptions}
						queryKey={COUNTRY_QUERY_KEY}
						selectedValue={selectedCountryCode}
					/>
					<FilterDropdown
						options={SORTS.map((value) => ({ value, label: t(`mobile-money-providers.sort-${value}`) }))}
						queryKey={SORT_QUERY_KEY}
						selectedValue={sort}
						clearValue={DEFAULT_SORT}
					/>
				</>
			}
			totalCount={providers.length}
			countLabel={t('mobile-money-providers.provider-count', { count: visibleProviders.length })}
			search={{
				label: t('mobile-money-providers.search-label'),
				placeholder: t('mobile-money-providers.search-placeholder'),
				compactPlaceholder: t('mobile-money-providers.search-placeholder-count', { count: visibleProviders.length }),
				query: searchQuery,
			}}
		>
			<CardGrid
				columns="four"
				emptyMessage={t(
					selectedCountryCode || activeOnly || searchQuery
						? 'mobile-money-providers.no-results'
						: 'mobile-money-providers.empty',
				)}
			>
				{visibleProviders.map((provider) => (
					<CardGridItem key={provider.id}>
						<OrganizationCard
							title={provider.name}
							logoSrc={provider.logoSrc}
							href={provider.href}
							countries={provider.countries}
							countriesLabel={
								provider.countries.length === 1
									? provider.countries[0]?.name
									: t('mobile-money-providers.country-count', { count: provider.countries.length })
							}
							status={isActiveProvider(provider, selectedCountryCode) ? t('mobile-money-providers.active') : undefined}
						/>
					</CardGridItem>
				))}
			</CardGrid>
		</OverviewFilterBar>
	);
};

export const MobileMoneyProviderGridBlock = async ({ blok, lang, currency, searchParams }: Props) => {
	const t = await getTranslations('website-common');

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<Suspense fallback={<AppLoadingSkeleton message={t('mobile-money-providers.loading')} />}>
				<MobileMoneyProvidersOverview lang={lang} currency={currency} searchParams={searchParams} />
			</Suspense>
		</BlockWrapper>
	);
};
