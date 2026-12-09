import { ImpactMeasurementDataGate } from '@/app/[lang]/[currency]/programs/impact-measurement/data-gate';
import { ImpactMeasurementResultsSkeleton } from '@/app/[lang]/[currency]/programs/impact-measurement/results-skeleton';
import { ImpactMeasurementView } from '@/app/[lang]/[currency]/programs/impact-measurement/view';
import type { AnySearchParams } from '@/app/page-props';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { toImpactMeasurementScope } from '@/components/content-blocks/impact-measurement.utils';
import type { ImpactMeasurement } from '@/generated/storyblok/types/109655/storyblok-components';
import { WebsiteLanguage } from '@/lib/i18n/utils';
import {
	getCountriesAction,
	getFocusesAction,
	getProgramsAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { Suspense } from 'react';

type Props = {
	blok: ImpactMeasurement;
	lang: WebsiteLanguage;
	// The filter panel keeps the visitor's filters in the URL
	searchParams?: Promise<AnySearchParams>;
};

const getScope = async (blok: ImpactMeasurement, lang: WebsiteLanguage) => {
	const [countriesResult, programsResult, focusesResult] = await Promise.all([
		blok.filterCountries?.length ? getCountriesAction(lang) : null,
		blok.filterPrograms?.length ? getProgramsAction(lang) : null,
		blok.filterFocuses?.length ? getFocusesAction(lang) : null,
	]);

	return toImpactMeasurementScope(blok, {
		countries: countriesResult?.success ? countriesResult.data : [],
		programs: programsResult?.success ? programsResult.data : [],
		focuses: focusesResult?.success ? focusesResult.data : [],
	});
};

const ImpactMeasurementForSearchParams = async ({
	blok,
	lang,
	searchParams,
	scope,
}: Props & { scope: SurveyImpactFilters }) => {
	const visitorParams = (await searchParams) ?? {};

	return (
		<ImpactMeasurementView
			lang={lang}
			scope={scope}
			searchParams={blok.hideFilters ? undefined : visitorParams}
			{...blockMargins(blok)}
		/>
	);
};

export const ImpactMeasurementBlock = async ({ blok, lang, searchParams }: Props) => {
	const scope = await getScope(blok, lang);
	if (!scope) {
		return null;
	}

	return (
		// Outside the Suspense boundary, so a block without data never shows its skeleton first
		<ImpactMeasurementDataGate scope={scope}>
			<div {...storyblokEditable(blok)}>
				<Suspense
					fallback={
						<BlockWrapper {...blockMargins(blok)}>
							<ImpactMeasurementResultsSkeleton />
						</BlockWrapper>
					}
				>
					<ImpactMeasurementForSearchParams blok={blok} lang={lang} searchParams={searchParams} scope={scope} />
				</Suspense>
			</div>
		</ImpactMeasurementDataGate>
	);
};
