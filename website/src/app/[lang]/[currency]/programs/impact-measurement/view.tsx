import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { ParsedUrlQueryInput } from 'querystring';
import { Suspense } from 'react';
import { ImpactMeasurementFilterSection } from './filter-section';
import { IMPACT_FILTER_QUERY_KEYS } from './filters.constants';
import { ImpactMeasurementResults } from './results';
import { ImpactMeasurementResultsSkeleton } from './results-skeleton';
import { ImpactMeasurementStudyDetailsSkeleton } from './study-details-skeleton';
import { ImpactMeasurementStudyDetails } from './summary';

const filterQueryKeys: string[] = Object.values(IMPACT_FILTER_QUERY_KEYS);

type ImpactMeasurementViewProps = {
	lang: string;
	searchParams: ParsedUrlQueryInput;
	showStudyDetails?: boolean;
	variant?: 'standalone' | 'embedded';
};

export const ImpactMeasurementView = ({
	lang,
	searchParams,
	showStudyDetails = true,
	variant = 'standalone',
}: ImpactMeasurementViewProps) => {
	const normalizedSearchParams: Record<string, string | undefined> = Object.fromEntries(
		Object.entries(searchParams).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
	);
	// Only the filters: other params, such as the open filter panel, must not reload the results
	const suspenseKey = Object.entries(normalizedSearchParams)
		.filter(([key, value]) => filterQueryKeys.includes(key) && typeof value === 'string' && value.length > 0)
		.sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
		.map(([key, value]) => `${key}=${value}`)
		.join('&');

	return (
		<div className="space-y-3 pb-16">
			{variant === 'standalone' ? (
				<BlockWrapper marginTop="none" marginBottom="none">
					<div className="space-y-6 pb-6">
						<ImpactMeasurementFilterSection lang={lang} />

						<Suspense key={`summary-${suspenseKey}`} fallback={<ImpactMeasurementStudyDetailsSkeleton />}>
							<ImpactMeasurementStudyDetails lang={lang} searchParams={normalizedSearchParams} />
						</Suspense>
					</div>
				</BlockWrapper>
			) : null}
			{variant === 'embedded' && showStudyDetails ? (
				<BlockWrapper marginTop="none" marginBottom="none">
					<div className="pb-6">
						<Suspense key={`summary-${suspenseKey}`} fallback={<ImpactMeasurementStudyDetailsSkeleton />}>
							<ImpactMeasurementStudyDetails lang={lang} searchParams={normalizedSearchParams} />
						</Suspense>
					</div>
				</BlockWrapper>
			) : null}
			<Suspense key={suspenseKey} fallback={<ImpactMeasurementResultsSkeleton />}>
				<ImpactMeasurementResults searchParams={normalizedSearchParams} />
			</Suspense>
		</div>
	);
};
