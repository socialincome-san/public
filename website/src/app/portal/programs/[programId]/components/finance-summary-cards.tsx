import { type ProgramFinanceSummary } from '@/modules/programs/program.types';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { StatDonut } from '@socialincome/design-system/data-display/stat-donut/stat-donut';
import { StatList, StatListRow } from '@socialincome/design-system/data-display/stat-list/stat-list';
import { StatPanel } from '@socialincome/design-system/data-display/stat-panel/stat-panel';
import { StatProgress } from '@socialincome/design-system/data-display/stat-progress/stat-progress';
import { TriangleAlert } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { formatStatMoney } from './stat-formatters';

export const FinanceSummaryCards = async ({ summary }: { summary: ProgramFinanceSummary }) => {
	const t = await getTranslations('website-common.program-stats');
	// Intl writes negative amounts as "USD-2", and amounts just below zero as "-0"
	const money = (amount: number) =>
		formatStatMoney(Math.abs(amount) < 0.5 ? 0 : amount, summary.currency).replace(/^([A-Z]{3})-/, '$1 -');
	const { lowCreditMonths, totalProgramCosts } = summary;
	const lowCreditText =
		lowCreditMonths === 0
			? t(summary.availableCredits >= 0.5 ? 'income.credits-short' : 'income.credits-empty')
			: t('income.credits-low', { count: lowCreditMonths ?? 0 });

	return (
		<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
			<StatPanel>
				<StatDonut
					title={t('income.title')}
					total={{ label: summary.currency, value: money(summary.totalFunding).replace(/^[A-Z]{3}\s*/, '') }}
					segments={[
						{
							label: t('income.campaigns'),
							value: money(summary.viaCampaigns),
							amount: summary.viaCampaigns,
						},
						{
							label: t('income.top-ups'),
							value: money(summary.viaTopUps),
							amount: summary.viaTopUps,
						},
						...(summary.coveredByReserves
							? [
									{
										label: t('income.reserves'),
										value: money(summary.paidFromReserves),
										amount: summary.paidFromReserves,
									},
								]
							: []),
					]}
				>
					<StatList>
						<StatListRow label={t('income.available-credits')} value={money(summary.availableCredits)} />
					</StatList>
					{lowCreditMonths === undefined ? null : (
						<Badge variant="secondary" size="lg">
							<TriangleAlert className="size-4" aria-hidden />
							{lowCreditText}
						</Badge>
					)}
				</StatDonut>
			</StatPanel>

			<StatPanel>
				<StatProgress
					title={t('costs.title')}
					start={{ label: t('costs.paid-out'), value: money(summary.paidOutSoFar) }}
					end={{ label: t('costs.total-budget'), value: totalProgramCosts === undefined ? '–' : money(totalProgramCosts) }}
					percent={summary.paidOutPercent ?? 0}
					percentPosition="start"
				/>
				<StatList>
					<StatListRow
						label={t('costs.remaining')}
						value={totalProgramCosts === undefined ? '–' : money(totalProgramCosts - summary.paidOutSoFar)}
					/>
					<StatListRow
						label={t('costs.paid-out-year', { year: String(summary.currentYear) })}
						value={money(summary.paidOutCurrentYear)}
					/>
				</StatList>
			</StatPanel>
		</div>
	);
};
