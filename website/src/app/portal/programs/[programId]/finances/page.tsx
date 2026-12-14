import type { SearchParamsPageProps } from '@/app/page-props';
import { FinanceStatPanels } from '@/app/portal/programs/[programId]/overview/components/finance-stat-panels';
import { StatsSection } from '@/app/portal/programs/[programId]/overview/components/stats-section';
import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { payoutForecastTableConfig } from '@/components/data-table/configs/payout-forecast-table.config';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { getPaginatedPayoutForecastTableView } from '@/modules/payouts/payout.service';
import { PAYOUT_FORECAST_MONTHS_AHEAD } from '@/modules/payouts/payout.types';
import { getProgramDashboardStats } from '@/modules/programs/program-stats.service';
import { requireSession } from '@/server/session';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

type Props = SearchParamsPageProps & { params: Promise<{ programId: string }> };

export default function ProgramFinancesPage({ params, searchParams }: Props) {
	return (
		<BlockWrapper marginTop="none" marginBottom="none">
			<div className="space-y-6">
				<Suspense fallback={<AppLoadingSkeleton />}>
					<FinancesStatsDataLoader params={params} />
				</Suspense>
				<Card>
					<Suspense fallback={<AppLoadingSkeleton />}>
						<FinancesProgramScopedDataLoader params={params} searchParams={searchParams} />
					</Suspense>
				</Card>
			</div>
		</BlockWrapper>
	);
}

// Own boundary so the forecast table does not wait for the dashboard stats
const FinancesStatsDataLoader = async ({ params }: Pick<Props, 'params'>) => {
	const { programId } = await params;
	const statsResult = await getProgramDashboardStats(programId);

	if (!statsResult.success) {
		return <div className="p-4">Error loading financial statistics</div>;
	}

	return (
		<StatsSection>
			<FinanceStatPanels stats={statsResult.data} />
		</StatsSection>
	);
};

const FinancesProgramScopedDataLoader = async ({ params, searchParams }: Props) => {
	const { programId } = await params;
	const resolvedSearchParams = await searchParams;
	const tableQuery = tableQueryFromSearchParams(resolvedSearchParams);
	const user = await requireSession('user');
	const t = await getTranslations('website-common');

	const result = await getPaginatedPayoutForecastTableView(user.id, programId, PAYOUT_FORECAST_MONTHS_AHEAD, tableQuery);

	const error = result.success ? null : result.error;
	const rows = result.success ? result.data.tableRows : [];
	const totalRows = result.success ? result.data.totalCount : 0;

	return (
		<ConfiguredDataTableClient
			config={payoutForecastTableConfig}
			titleInfoTooltip={t('program-detail-page.payout-forecast-info')}
			rows={rows}
			error={error}
			query={{ ...tableQuery, totalRows }}
		/>
	);
};
