import { type ProgramDashboardStats } from '@/modules/programs/program.types';
import { StatGrid } from '@socialincome/design-system/data-display/stat-grid/stat-grid';
import { StatHeadline } from '@socialincome/design-system/data-display/stat-headline/stat-headline';
import { StatPanel } from '@socialincome/design-system/data-display/stat-panel/stat-panel';
import { StatProgress } from '@socialincome/design-system/data-display/stat-progress/stat-progress';
import { Stat } from '@socialincome/design-system/data-display/stat/stat';
import { getTranslations } from 'next-intl/server';
import { formatStatNumber } from '../../components/stat-formatters';

type OperationalStatPanelsProps = {
	programId: string;
	stats: ProgramDashboardStats;
};

export const OperationalStatPanels = async ({ programId, stats }: OperationalStatPanelsProps) => {
	const t = await getTranslations('website-common.program-stats');

	return (
		<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
			<StatPanel href={`/portal/programs/${programId}/recipients`}>
				<StatHeadline
					title={t('recipients.title')}
					value={t('recipients.total-value', {
						count: stats.recipientsCount,
						value: formatStatNumber(stats.recipientsCount),
					})}
					info={{ label: t('recipients.total-info-label'), content: t('recipients.total-info') }}
				/>
				<StatGrid>
					<Stat
						label={t('recipients.future')}
						value={formatStatNumber(stats.futureRecipientsCount)}
						info={t('recipients.future-info')}
					/>
					<Stat
						label={t('recipients.active')}
						value={formatStatNumber(stats.activeRecipientsCount)}
						info={t('recipients.active-info')}
					/>
					<Stat
						label={t('recipients.suspended')}
						value={formatStatNumber(stats.suspendedRecipientsCount)}
						info={t('recipients.suspended-info')}
					/>
					<Stat
						label={t('recipients.interrupted')}
						value={formatStatNumber(stats.interruptedRecipientsCount)}
						info={t('recipients.interrupted-info')}
					/>
					<Stat
						label={t('recipients.completed')}
						value={formatStatNumber(stats.completedRecipientsCount)}
						info={t('recipients.completed-info')}
					/>
				</StatGrid>
			</StatPanel>

			<StatPanel href={`/portal/programs/${programId}/surveys`}>
				<StatProgress
					title={t('surveys.title')}
					start={{
						label: t('surveys.completed'),
						value: formatStatNumber(stats.completedSurveysCount),
						info: t('surveys.completed-info'),
					}}
					end={{
						label: t('surveys.total'),
						value: formatStatNumber(stats.totalSurveysCount),
						info: t('surveys.total-info'),
					}}
					percent={stats.surveyCompletionPercent}
				/>
			</StatPanel>
		</div>
	);
};
