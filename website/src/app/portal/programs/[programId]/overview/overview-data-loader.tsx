import { getProgramNameById } from '@/modules/programs/program-reference.service';
import { getProgramDashboardStats, isReadyForFirstPayoutInterval } from '@/modules/programs/program-stats.service';
import { getProgramSlugById } from '@/modules/programs/program.service';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { FinanceStatPanels } from '../components/finance-stat-panels';
import { SectionTitle } from '../components/section-title';
import { StatsSection } from '../components/stats-section';
import { FirstIntervalFundingSection } from './components/first-interval-funding-section';
import { OperationalStatPanels } from './components/operational-stat-panels';
import { ProgramSetupSection } from './components/program-setup-section';

type Props = {
	params: Promise<{ programId: string }>;
};

export default async function OverviewProgramScopedDataLoader({ params }: Props) {
	const { programId } = await params;

	const programNameResult = await getProgramNameById(programId);
	const programSlugResult = await getProgramSlugById(programId);
	if (!programSlugResult.success || !programSlugResult.data) {
		return <div className="p-4">Error loading the program overview</div>;
	}
	const programSlug = programSlugResult.success ? programSlugResult.data : undefined;

	if (!programNameResult.success || !programNameResult.data) {
		return <div className="p-4">Error loading the program overview</div>;
	}

	const statsResult = await getProgramDashboardStats(programId);

	if (!statsResult.success) {
		return <div className="p-4">Error loading financial statistics</div>;
	}

	const stats = statsResult.data;

	const readyForFirstPayoutResult = await isReadyForFirstPayoutInterval(programId);
	const readyForFirstPayout = readyForFirstPayoutResult.success ? readyForFirstPayoutResult.data : false;
	const publicUrl = `/programs/${programSlug}`;

	return (
		<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
			<div className="space-y-6 lg:col-span-9">
				{!readyForFirstPayout && (
					<>
						<ProgramSetupSection programId={programId} publicUrl={publicUrl} />
						<FirstIntervalFundingSection programId={programId} stats={stats} />
					</>
				)}

				<StatsSection>
					<FinanceStatPanels stats={stats} creditsHref={`/portal/programs/${programId}/finances`} />
					<OperationalStatPanels programId={programId} stats={stats} />
				</StatsSection>
			</div>

			<div className="space-y-4 lg:col-span-3">
				<div className="flex items-center gap-2">
					<SectionTitle>Your public page</SectionTitle>
					<Link
						href={publicUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="text-muted-foreground hover:text-foreground transition-colors"
						aria-label="Open public page in new tab"
					>
						<ExternalLink className="size-4" />
					</Link>
				</div>

				<iframe
					className="border-background rounded-3xl border-8 shadow-lg"
					title="Program Overview"
					width="100%"
					height="418px"
					src={publicUrl}
				/>
			</div>
		</div>
	);
}
