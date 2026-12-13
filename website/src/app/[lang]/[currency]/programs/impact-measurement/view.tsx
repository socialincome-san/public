import { getSurveyImpactFilterOptions } from '@/modules/surveys/survey.cache';
import { type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { ParsedUrlQueryInput } from 'querystring';
import { type ComponentProps, Suspense } from 'react';
import { ImpactMeasurementFilterSection } from './filter-section';
import { keepOfferedFilters, toImpactServiceFilters } from './filters.server';
import { ImpactMeasurementResults } from './results';
import { ImpactMeasurementResultsSkeleton } from './results-skeleton';
import { ImpactMeasurementStudyDetailsSkeleton } from './study-details-skeleton';
import { ImpactMeasurementStudyDetails } from './summary';

type ImpactMeasurementViewProps = Pick<ComponentProps<typeof BlockWrapper>, 'marginTop' | 'marginBottom'> & {
	lang: string;
	/** Fixed selection of the data; the visitor's filters only narrow it further */
	scope?: SurveyImpactFilters;
	/** The visitor's filters from the URL. Without it the view has no filter panel. */
	searchParams?: ParsedUrlQueryInput;
	showStudyDetails?: boolean;
};

const getVisitorFilters = async (searchParams: ParsedUrlQueryInput, scope?: SurveyImpactFilters) => {
	// A repeated key (?country=GH&country=SL) counts as not set, as it does in the filter panel
	const filters = toImpactServiceFilters(
		Object.fromEntries(
			Object.entries(searchParams).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
		),
	);
	const filterOptionsResult = await getSurveyImpactFilterOptions(scope);

	// After a failed lookup the panel has no options to show, so their filters must not apply unseen
	return keepOfferedFilters(
		filters,
		filterOptionsResult.success
			? filterOptionsResult.data
			: { countries: [], focuses: [], programs: [], questionnaires: [] },
		scope,
	);
};

export const ImpactMeasurementView = async ({
	lang,
	scope,
	searchParams,
	showStudyDetails = true,
	marginTop,
	marginBottom,
}: ImpactMeasurementViewProps) => {
	const filters = searchParams ? await getVisitorFilters(searchParams, scope) : {};
	// Only the filters: other params, such as the open filter panel, must not reload the results
	const suspenseKey = JSON.stringify(filters);

	return (
		<BlockWrapper marginTop={marginTop} marginBottom={marginBottom}>
			<div className="space-y-6">
				{searchParams ? <ImpactMeasurementFilterSection lang={lang} scope={scope} /> : null}
				{showStudyDetails ? (
					<Suspense key={`summary-${suspenseKey}`} fallback={<ImpactMeasurementStudyDetailsSkeleton />}>
						<ImpactMeasurementStudyDetails lang={lang} filters={filters} scope={scope} />
					</Suspense>
				) : null}
				<Suspense key={suspenseKey} fallback={<ImpactMeasurementResultsSkeleton />}>
					<ImpactMeasurementResults filters={filters} scope={scope} />
				</Suspense>
			</div>
		</BlockWrapper>
	);
};
