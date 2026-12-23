import { type ProgramDashboardStats } from '@/modules/programs/program.types';
import { StatGrid } from '@socialincome/design-system/data-display/stat-grid/stat-grid';
import { StatHeadline } from '@socialincome/design-system/data-display/stat-headline/stat-headline';
import { StatPanel } from '@socialincome/design-system/data-display/stat-panel/stat-panel';
import { StatProgress } from '@socialincome/design-system/data-display/stat-progress/stat-progress';
import { Stat } from '@socialincome/design-system/data-display/stat/stat';
import { StatusIndicator } from '@socialincome/design-system/feedback/status-indicator/status-indicator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@socialincome/design-system/overlays/tool-tip/tool-tip';
import { getTranslations } from 'next-intl/server';
import { formatStatMoney, formatStatNumber } from './stat-formatters';

type FinanceStatPanelsProps = {
	stats: ProgramDashboardStats;
	creditsHref?: string;
};

const getCreditState = (creditsInIntervals: number, totalExpected: number) => {
	if (creditsInIntervals < 1) {
		return { key: 'not-secured', status: 'critical' } as const;
	}
	if (creditsInIntervals >= totalExpected) {
		return { key: 'fully-funded', status: 'positive' } as const;
	}
	if (creditsInIntervals > 3) {
		return { key: 'healthy', status: 'positive' } as const;
	}
	if (creditsInIntervals >= 1) {
		return { key: 'low', status: 'warning' } as const;
	}

	return { key: 'unknown', status: 'neutral' } as const;
};

export const FinanceStatPanels = async ({ stats, creditsHref }: FinanceStatPanelsProps) => {
	const t = await getTranslations('website-common.program-stats');
	const creditState = getCreditState(stats.availableCreditsInIntervals, stats.totalExpectedIntervals);
	const projectedRemainingProgramCurrency = stats.totalProgramCostsProgramCurrency - stats.paidOutSoFarProgramCurrency;

	return (
		<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
			<StatPanel href="/portal/management/contributions">
				<StatProgress
					title={t('contributions.title')}
					start={{
						label: t('contributions.total'),
						value: formatStatMoney(stats.contributedToProgramSoFarChf, 'CHF'),
						info: t('contributions.total-info'),
					}}
					end={{
						label: t('contributions.program-cost'),
						value: formatStatMoney(stats.totalProgramCostsChf, 'CHF'),
						info: t('contributions.program-cost-info'),
					}}
					percent={stats.fundingProgressPercent}
				/>
				<StatGrid>
					<Stat
						label={t('contributions.contributors')}
						value={formatStatNumber(stats.contributorsCount)}
						info={t('contributions.contributors-info')}
					/>
					<Stat
						label={t('contributions.count')}
						value={formatStatNumber(stats.contributionsCount)}
						info={t('contributions.count-info')}
					/>
					<Stat
						label={t('contributions.average')}
						value={formatStatMoney(stats.averageContributionChf, 'CHF')}
						info={t('contributions.average-info')}
					/>
					<Stat
						label={t('contributions.via-stripe')}
						value={formatStatMoney(stats.contributedViaStripeChf, 'CHF')}
						info={t('contributions.via-stripe-info')}
					/>
					<Stat
						label={t('contributions.via-wire-transfer')}
						value={formatStatMoney(stats.contributedViaWireTransferChf, 'CHF')}
						info={t('contributions.via-wire-transfer-info')}
					/>
					<Stat
						label={t('contributions.others')}
						value={formatStatMoney(stats.contributedViaOthersChf, 'CHF')}
						info={t('contributions.others-info')}
					/>
				</StatGrid>
			</StatPanel>

			<StatPanel href="/portal/delivery/payouts">
				<StatProgress
					title={t('payouts.title')}
					start={{
						label: t('payouts.paid-out'),
						value: formatStatMoney(stats.paidOutSoFarProgramCurrency, stats.payoutCurrency),
						info: t('payouts.paid-out-info'),
					}}
					end={{
						label: t('payouts.program-cost'),
						value: formatStatMoney(stats.totalProgramCostsProgramCurrency, stats.payoutCurrency),
						info: t('payouts.program-cost-info'),
					}}
					percent={stats.payoutProgressPercent}
				/>
				<StatGrid>
					<Stat
						label={t('payouts.per-interval')}
						value={formatStatMoney(stats.payoutPerInterval, stats.payoutCurrency)}
						info={t('payouts.per-interval-info')}
					/>
					<Stat label={t('payouts.interval')} value={stats.payoutInterval} info={t('payouts.interval-info')} />
					<Stat
						label={t('payouts.duration')}
						value={t('payouts.duration-value', {
							count: stats.programDurationInMonths,
							value: formatStatNumber(stats.programDurationInMonths),
						})}
						info={t('payouts.duration-info')}
					/>
					<Stat
						label={t('payouts.projected-remaining')}
						value={formatStatMoney(projectedRemainingProgramCurrency, stats.payoutCurrency)}
						info={t('payouts.projected-remaining-info')}
					/>
					<Stat label={t('payouts.done')} value={formatStatNumber(stats.payoutsDoneCount)} info={t('payouts.done-info')} />
					<Stat
						label={t('payouts.remaining')}
						value={formatStatNumber(stats.remainingPayoutsCount)}
						info={t('payouts.remaining-info')}
					/>
				</StatGrid>
			</StatPanel>

			<StatPanel href={creditsHref}>
				<StatHeadline
					title={t('credits.title')}
					value={t('credits.intervals-value', {
						count: stats.availableCreditsInIntervals,
						value: formatStatNumber(stats.availableCreditsInIntervals, 1),
					})}
					info={{ label: t('credits.intervals-info-label'), content: t('credits.intervals-info') }}
				/>
				<StatGrid>
					<Stat
						label={t('credits.available')}
						value={formatStatMoney(stats.availableCreditsProgramCurrency, stats.payoutCurrency)}
						info={t('credits.available-info')}
					/>
					<Stat
						label={t('credits.cost-per-interval')}
						value={formatStatMoney(stats.costPerIntervalProgramCurrency, stats.payoutCurrency)}
						info={t('credits.cost-per-interval-info')}
					/>
					<Stat
						label={t('credits.status')}
						info={t('credits.status-info')}
						value={
							<Tooltip>
								<TooltipTrigger asChild>
									<StatusIndicator status={creditState.status} label={t(`credits.status-${creditState.key}`)} />
								</TooltipTrigger>
								<TooltipContent sideOffset={8}>{t(`credits.status-${creditState.key}-info`)}</TooltipContent>
							</Tooltip>
						}
					/>
					<Stat
						label={t('credits.remaining-intervals')}
						value={formatStatNumber(stats.remainingIntervalsCount)}
						info={t('credits.remaining-intervals-info')}
					/>
				</StatGrid>
			</StatPanel>
		</div>
	);
};
