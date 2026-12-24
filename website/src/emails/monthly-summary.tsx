import type { MonthlySummary, MonthlySummaryStats } from '@/modules/monthly-summaries/monthly-summary.types';
import { LetterCard, LetterHighlight, LetterList, LetterListItem, LetterSubheading } from './letter-layout';
import { renderEmail, type RenderedEmailContent } from './render-email';
import { StaffLetter } from './staff-letter';

export const renderMonthlySummary = (summary: MonthlySummary): Promise<RenderedEmailContent> => {
	const month = summary.period.from.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
	const moneyIn = `CHF ${formatAmount(summary.moneyIn.amountChf)}`;
	const moneyOut = `CHF ${formatAmount(summary.moneyOut.amountChf)}`;
	const { contributors, campaigns, programs, recipients } = summary.new;
	const { overall, countries, localPartners } = summary.stats;

	return renderEmail(
		`Monthly summary — ${month}`,
		<StaffLetter
			preview={`${moneyIn} in, ${moneyOut} out`}
			title={
				<>
					Monthly summary
					<br />
					<LetterHighlight>{month}</LetterHighlight>
				</>
			}
		>
			<LetterSubheading>Money</LetterSubheading>
			<LetterList>
				<LetterListItem>{`In: ${moneyIn} (${summary.moneyIn.count} contributions)`}</LetterListItem>
				<LetterListItem>{`Out: ${moneyOut} (${summary.moneyOut.count} payouts)`}</LetterListItem>
			</LetterList>
			<LetterSubheading>New</LetterSubheading>
			<LetterList>
				<LetterListItem>{`${contributors} contributors`}</LetterListItem>
				<LetterListItem>{`${campaigns} campaigns`}</LetterListItem>
				<LetterListItem>{`${programs} programs`}</LetterListItem>
				<LetterListItem>{`${recipients} recipients`}</LetterListItem>
			</LetterList>
			<LetterSubheading>Overall</LetterSubheading>
			<LetterCard title="All programs">
				<StatsLines stats={overall} />
			</LetterCard>
			<LetterSubheading>Countries</LetterSubheading>
			{Object.entries(countries).map(([country, stats]) => (
				<LetterCard key={country} title={country}>
					<StatsLines stats={stats} />
				</LetterCard>
			))}
			<LetterSubheading>Local program partners</LetterSubheading>
			{localPartners.map((partner) => (
				<LetterCard key={partner.name} label={partner.countryIsoCodes.join(', ') || 'n/a'} title={partner.name}>
					{`Programs: ${partner.programs}`}
					<br />
					<StatsLines stats={partner.stats} />
				</LetterCard>
			))}
		</StaffLetter>,
	);
};

const StatsLines = ({ stats: { recipients, candidates, payouts } }: { stats: MonthlySummaryStats }) => (
	<>
		{`Recipients: ${recipients.active} active, ${recipients.former} former, ${recipients.suspended} suspended, ${recipients.future} future`}
		<br />
		{`Candidates: ${candidates}`}
		<br />
		{`Payouts: ${payouts.total} total, ${payouts.confirmed} confirmed, ${payouts.contested} contested, ${payouts.failed} failed`}
	</>
);

const formatAmount = (amount: number): string => amount.toLocaleString('en-CH').replaceAll('’', "'");
