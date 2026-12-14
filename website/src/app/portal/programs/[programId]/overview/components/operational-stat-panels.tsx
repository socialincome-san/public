import { type ProgramDashboardStats } from '@/modules/programs/program.types';
import { StatGrid } from '@socialincome/design-system/data-display/stat-grid/stat-grid';
import { StatHeadline } from '@socialincome/design-system/data-display/stat-headline/stat-headline';
import { StatPanel } from '@socialincome/design-system/data-display/stat-panel/stat-panel';
import { StatProgress } from '@socialincome/design-system/data-display/stat-progress/stat-progress';
import { Stat } from '@socialincome/design-system/data-display/stat/stat';
import { formatStatNumber } from '../../components/stat-formatters';

type OperationalStatPanelsProps = {
	programId: string;
	stats: ProgramDashboardStats;
};

export const OperationalStatPanels = ({ programId, stats }: OperationalStatPanelsProps) => {
	const recipientsTotalExplanation = 'Recipients is the total number of recipients linked to this program.';
	const futureRecipientsExplanation = 'Future recipients have a start date in the future and are not yet payout eligible.';
	const activeRecipientsExplanation = 'Active recipients are started, not suspended, and not completed.';
	const suspendedRecipientsExplanation =
		'Suspended recipients have a suspension date at or before now and are not counted as active.';
	const interruptedRecipientsExplanation = 'Interrupted recipients (e.g. deceased) receive no further payouts or surveys.';
	const completedRecipientsExplanation =
		'Completed recipients have paid or confirmed payout count at least equal to expected intervals for the current program setup.';
	const completedSurveysExplanation = 'Completed surveys counts surveys with completed status.';
	const totalSurveysExplanation = 'Total surveys counts all surveys linked to recipients in this program.';

	return (
		<div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
			<StatPanel href={`/portal/programs/${programId}/recipients`}>
				<StatHeadline
					title="Recipient Status"
					value={`${formatStatNumber(stats.recipientsCount)} recipients`}
					info={{ label: 'Show recipients total explanation', content: recipientsTotalExplanation }}
				/>
				<StatGrid>
					<Stat label="Future" value={formatStatNumber(stats.futureRecipientsCount)} info={futureRecipientsExplanation} />
					<Stat label="Active" value={formatStatNumber(stats.activeRecipientsCount)} info={activeRecipientsExplanation} />
					<Stat
						label="Suspended"
						value={formatStatNumber(stats.suspendedRecipientsCount)}
						info={suspendedRecipientsExplanation}
					/>
					<Stat
						label="Interrupted"
						value={formatStatNumber(stats.interruptedRecipientsCount)}
						info={interruptedRecipientsExplanation}
					/>
					<Stat
						label="Completed"
						value={formatStatNumber(stats.completedRecipientsCount)}
						info={completedRecipientsExplanation}
					/>
				</StatGrid>
			</StatPanel>

			<StatPanel href={`/portal/programs/${programId}/surveys`}>
				<StatProgress
					title="Survey Progress"
					start={{
						label: 'Completed Surveys',
						value: formatStatNumber(stats.completedSurveysCount),
						info: completedSurveysExplanation,
					}}
					end={{
						label: 'Total Surveys',
						value: formatStatNumber(stats.totalSurveysCount),
						info: totalSurveysExplanation,
					}}
					percent={stats.surveyCompletionPercent}
				/>
			</StatPanel>
		</div>
	);
};
