import type { AnySearchParams } from '@/app/page-props';
import { blockMargins } from '@/components/content-blocks/block-margins';
import {
	filterUniversities,
	sortUniversities,
	sortUniversityVolunteers,
	type UniversityGridItem,
	type UniversitySort,
} from '@/components/content-blocks/university-grid.utils';
import { FilterDropdown } from '@/components/filters/filter-dropdown';
import { getQueryValue, getSearchQuery } from '@/components/filters/filter-query';
import { OverviewFilterBar } from '@/components/filters/overview-filter-bar';
import { hasUniversityPage } from '@/components/storyblok/university/university.utils';
import type { UniversityGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsitePersonLink,
	createWebsiteUniversityLink,
	getOptionCode,
	getPersonAvatarSrc,
	getPersonDisplayName,
	groupVolunteersByUniversity,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import { getAllPersonsAction, getUniversitiesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { OrganizationCard } from '@socialincome/design-system/data-display/organization-card/organization-card';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

const COUNTRY_QUERY_KEY = 'country';
const SORT_QUERY_KEY = 'sort';
const DEFAULT_SORT: UniversitySort = 'name';

type Props = {
	blok: UniversityGrid;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// The filter bar keeps its filters, sort order and search in the URL
	searchParams?: Promise<AnySearchParams>;
};

const UniversitiesOverview = async ({ lang, currency, searchParams }: Omit<Props, 'blok'>) => {
	const [t, tJournal, tCountries, query, universitiesResult, personsResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('website-journal'),
		getTranslations('countries'),
		searchParams,
		getUniversitiesAction(lang),
		getAllPersonsAction(lang),
	]);
	// An empty grid would claim that no volunteer studied anywhere
	if (!universitiesResult.success || !personsResult.success) {
		return <p className="text-destructive">{t('universities-page.load-error')}</p>;
	}
	const volunteersByUniversity = groupVolunteersByUniversity(personsResult.data);
	const universities = universitiesResult.data
		.map(({ uuid, slug, content }): UniversityGridItem => {
			const countryCode = toCountryCode(getOptionCode(content.country));

			return {
				id: uuid,
				name: content.name,
				shortName: content.shortName ?? '',
				city: content.city ?? '',
				logoSrc: content.logoIcon?.filename ?? undefined,
				href: hasUniversityPage({ content }) ? createWebsiteUniversityLink(slug, lang, currency) : undefined,
				country: countryCode ? { code: countryCode, name: tCountries(countryCode) } : undefined,
				volunteers: sortUniversityVolunteers(
					(volunteersByUniversity[uuid] ?? []).map((person) => ({
						name: getPersonDisplayName(person),
						imageSrc: getPersonAvatarSrc(person) ?? undefined,
						href: createWebsitePersonLink(person.slug, lang, currency),
						isActive: person.content.volunteerStatus === 'active',
					})),
					lang,
				),
			};
		})
		// The page shows where volunteers studied; a university nobody is linked to yet is not one of them
		.filter((university) => university.volunteers.length > 0);
	const countryOptions = [
		...new Map(universities.flatMap(({ country }) => (country ? [[country.code, country]] : []))).values(),
	]
		.map(({ code, name }) => ({ value: code, label: name }))
		.toSorted((a, b) => a.label.localeCompare(b.label, lang));
	const countryQuery = getQueryValue(query, COUNTRY_QUERY_KEY).toUpperCase();
	const selectedCountryCode = countryOptions.some((option) => option.value === countryQuery) ? countryQuery : undefined;
	const sort: UniversitySort = getQueryValue(query, SORT_QUERY_KEY) === 'volunteers' ? 'volunteers' : DEFAULT_SORT;
	const searchQuery = getSearchQuery(query);
	const visibleUniversities = sortUniversities(
		filterUniversities(universities, { countryCode: selectedCountryCode, searchQuery }),
		sort,
		lang,
	);

	return (
		<OverviewFilterBar
			filters={
				<>
					<FilterDropdown
						allLabel={t('universities-page.all-countries', { count: countryOptions.length })}
						options={countryOptions}
						queryKey={COUNTRY_QUERY_KEY}
						selectedValue={selectedCountryCode}
					/>
					<FilterDropdown
						options={[
							{ value: 'name', label: t('universities-page.sort-name') },
							{ value: 'volunteers', label: t('universities-page.sort-volunteers') },
						]}
						queryKey={SORT_QUERY_KEY}
						selectedValue={sort}
						clearValue={DEFAULT_SORT}
					/>
				</>
			}
			totalCount={universities.length}
			countLabel={t('universities-page.university-count', { count: visibleUniversities.length })}
			search={{
				label: t('universities-page.search-label'),
				placeholder: t('universities-page.search-placeholder'),
				compactPlaceholder: t('universities-page.search-placeholder-count', { count: visibleUniversities.length }),
				query: searchQuery,
			}}
		>
			<CardGrid
				columns="four"
				emptyMessage={t(selectedCountryCode || searchQuery ? 'universities-page.no-results' : 'universities-page.empty')}
			>
				{visibleUniversities.map((university) => (
					<CardGridItem key={university.id}>
						<OrganizationCard
							title={university.name}
							logoSrc={university.logoSrc}
							href={university.href}
							country={university.country}
							people={university.volunteers}
							peopleLabel={tJournal('person.university-volunteers', { count: university.volunteers.length })}
						/>
					</CardGridItem>
				))}
			</CardGrid>
		</OverviewFilterBar>
	);
};

export const UniversityGridBlock = async ({ blok, lang, currency, searchParams }: Props) => {
	const t = await getTranslations('website-common');

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<Suspense fallback={<AppLoadingSkeleton message={t('universities-page.loading')} />}>
				<UniversitiesOverview lang={lang} currency={currency} searchParams={searchParams} />
			</Suspense>
		</BlockWrapper>
	);
};
