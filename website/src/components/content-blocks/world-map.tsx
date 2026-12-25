import { blockMargins } from '@/components/content-blocks/block-margins';
import { getStoryUuids } from '@/components/content-blocks/overview-grid.utils';
import {
	loadWorldMapGeometry,
	toUniversityEntries,
	toVolunteerEntries,
	WORLD_MAP_SIZE_CLASSES,
} from '@/components/content-blocks/world-map.utils';
import { WIDE_BREAKOUT_CLASSES } from '@/components/storyblok/journal/rich-text/image-with-caption';
import type { CountryCode } from '@/generated/prisma/enums';
import type { WorldMap } from '@/generated/storyblok/types/109655/storyblok-components';
import { getSafeNumberFormatLocale, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { toCountryCode } from '@/lib/types/country';
import { getAllPersonsAction, getUniversitiesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { cn } from '@socialincome/design-system/cn';
import { WorldMap as WorldMapView, type WorldMapEntry } from '@socialincome/design-system/data-display/world-map/world-map';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: WorldMap;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
};

// Storyblok stores an unselected option as ''
const option = <T extends string>(value: T | '' | undefined): T | undefined =>
	value === '' || value === undefined ? undefined : value;

export const WorldMapBlock = async ({ blok, lang, currency, placement = 'page' }: Props) => {
	const dataset = option(blok.dataset) ?? 'both';
	const [t, tCountries, universitiesResult, personsResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		dataset === 'volunteers' ? null : getUniversitiesAction(lang),
		dataset === 'universities' ? null : getAllPersonsAction(lang),
	]);
	if ((universitiesResult && !universitiesResult.success) || (personsResult && !personsResult.success)) {
		const error = (
			<Alert variant="destructive">
				<AlertDescription>{t('world-map.load-error')}</AlertDescription>
			</Alert>
		);

		return placement === 'article' ? (
			<div className="not-prose my-8" {...storyblokEditable(blok)}>
				{error}
			</div>
		) : (
			<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
				{error}
			</BlockWrapper>
		);
	}

	const countryName = (code: CountryCode) => tCountries(code);
	let entries: WorldMapEntry[] = [
		...toUniversityEntries(universitiesResult?.success ? universitiesResult.data : [], lang, currency, countryName),
		...toVolunteerEntries(personsResult?.success ? personsResult.data : [], lang, currency, countryName),
	];

	// Manual selection and the country filter narrow the datasets down
	const selectedUuids = new Set([...getStoryUuids(blok.selectedUniversities), ...getStoryUuids(blok.selectedVolunteers)]);
	if (option(blok.selection) === 'selected') {
		entries = entries.filter(({ id }) => selectedUuids.has(id));
	}
	const filterCountries = blok.filterCountries ?? [];
	if (filterCountries.length > 0) {
		// A value that is no country code matches nobody, rather than lifting the filter
		const allowed = new Set(filterCountries.map((value) => String(value).trim().toLowerCase()));
		entries = entries.filter(({ countryCode }) => countryCode && allowed.has(countryCode.toLowerCase()));
	}

	const highlighting = option(blok.countryHighlighting) ?? 'entries';
	const highlightedCountries =
		highlighting === 'none'
			? []
			: highlighting === 'selected'
				? (blok.highlightCountries ?? []).flatMap((value) => toCountryCode(String(value)) ?? [])
				: [...new Set(entries.flatMap(({ countryCode }) => countryCode ?? []))];

	const focus = option(blok.focus) ?? 'world';
	const geometry = await loadWorldMapGeometry(focus);
	const statsOf = (shownEntries: WorldMapEntry[]) => {
		const universityCount = shownEntries.filter(({ kind }) => kind === 'university').length;
		const volunteerCount = shownEntries.length - universityCount;
		const countryCount = new Set(shownEntries.flatMap(({ countryCode }) => countryCode ?? [])).size;

		return [
			...(dataset === 'volunteers' ? [] : [{ value: universityCount, label: t('world-map.stat-universities') }]),
			...(dataset === 'universities' ? [] : [{ value: volunteerCount, label: t('world-map.stat-volunteers') }]),
			{ value: countryCount, label: t('world-map.stat-countries') },
		];
	};

	const formatCountryName = (code: string) => {
		const countryCode = toCountryCode(code);

		return countryCode ? countryName(countryCode) : undefined;
	};
	const highlightsOf = (kind: string) =>
		highlighting === 'entries'
			? [...new Set(entries.filter((entry) => entry.kind === kind).flatMap(({ countryCode }) => countryCode ?? []))]
			: undefined;

	const map = (
		<WorldMapView
			label={t(`world-map.label-${dataset}`)}
			geometry={geometry}
			entries={entries}
			fit={option(blok.initialView) === 'content' ? 'entries' : 'frame'}
			appearance={option(blok.mapColor)}
			clouds={blok.clouds}
			highlightedCountries={highlightedCountries}
			display={option(blok.display)}
			pillContent={option(blok.pillContent)}
			interactive={!blok.static}
			animated={!blok.noAnimation}
			navigation={blok.navigation}
			countryPopups={blok.countryPopups}
			formatCountryName={formatCountryName}
			filters={
				blok.visitorFilter && dataset === 'both'
					? [
							{ label: t('world-map.filter-all') },
							{
								kind: 'university',
								label: t('world-map.filter-universities'),
								highlightedCountries: highlightsOf('university'),
							},
							{
								kind: 'volunteer',
								label: t('world-map.filter-volunteers'),
								highlightedCountries: highlightsOf('volunteer'),
							},
						]
					: undefined
			}
			stats={blok.showStats ? statsOf : undefined}
			locale={getSafeNumberFormatLocale(lang)}
			formatGroupLabel={(count, groupEntries) => {
				const kinds = new Set(groupEntries.map(({ imageShape }) => imageShape ?? 'portrait'));
				const key = kinds.size > 1 ? 'entries' : kinds.has('logo') ? 'universities' : 'people';

				return t(`world-map.group-${key}`, { count });
			}}
			texts={{
				zoomIn: t('world-map.zoom-in'),
				zoomOut: t('world-map.zoom-out'),
				zoomReset: t('world-map.zoom-reset'),
			}}
		/>
	);
	const header =
		blok.heading || blok.description ? (
			<div className="mb-8 flex flex-col items-center gap-4">
				{blok.heading ? <SectionHeading>{blok.heading}</SectionHeading> : null}
				{blok.description ? <p className="text-muted-foreground max-w-2xl text-center text-lg">{blok.description}</p> : null}
			</div>
		) : null;

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the lists, links and images of the map
		return (
			<div
				className={cn(
					'not-prose my-8',
					(option(blok.size) === 'large' || option(blok.size) === 'xl') && WIDE_BREAKOUT_CLASSES,
				)}
				{...storyblokEditable(blok)}
			>
				{header}
				{/* The article column already limits the standard size, and the wide sizes break out of it */}
				{option(blok.size) === 'compact' ? (
					<div className={cn('mx-auto w-full', WORLD_MAP_SIZE_CLASSES.compact)}>{map}</div>
				) : (
					map
				)}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{header}
			<div className={cn('mx-auto w-full', WORLD_MAP_SIZE_CLASSES[option(blok.size) ?? 'standard'])}>{map}</div>
		</BlockWrapper>
	);
};
