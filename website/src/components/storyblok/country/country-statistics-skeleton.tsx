import { skeletonBarClassName } from '@/components/skeletons/skeleton-bar';
import { cn } from '@socialincome/design-system/cn';
import { ComparisonTable } from '@socialincome/design-system/data-display/comparison-table/comparison-table';
import { getTranslations } from 'next-intl/server';
import { CountryStatisticsSection } from './country-statistics-section';

const ROW_COUNT = 5;

const skeletonColumn = (key: string) => ({
	key,
	icon: <span className={cn(skeletonBarClassName, 'size-6')} />,
	title: <span className={cn(skeletonBarClassName, 'inline-block h-5 w-24 align-middle')} />,
});

export const CountryStatisticsSkeleton = async () => {
	const t = await getTranslations('website-common');
	const title = t('countries-page.statistics.title');

	return (
		<CountryStatisticsSection title={title}>
			<ComparisonTable
				caption={title}
				rows={Array.from({ length: ROW_COUNT }, (_, index) => ({
					key: `row-${index}`,
					label: <span className={cn(skeletonBarClassName, 'inline-block h-4 w-24 align-middle')} />,
				}))}
				baseColumn={skeletonColumn('country')}
				comparedColumns={[skeletonColumn('compared')]}
			/>
		</CountryStatisticsSection>
	);
};
