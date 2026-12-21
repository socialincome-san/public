import { TIME_ZONE, type WebsiteLanguage } from '@/lib/i18n/utils';
import { formatDateLocale, formatNumberLocale } from '@/lib/utils/string-utils';
import type { GithubRepoStats } from '@/modules/github/github.types';
import { StatCard } from '@socialincome/design-system/data-display/stat-card/stat-card';
import { TrendBars } from '@socialincome/design-system/data-display/trend-bars/trend-bars';
import { GitCommitHorizontalIcon, GitForkIcon, StarIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

const REPOSITORY_URL = 'https://github.com/socialincome-san/public';

type Props = {
	stats: GithubRepoStats;
	lang: WebsiteLanguage;
};

export const StatsOverview = async ({ stats, lang }: Props) => {
	const t = await getTranslations('website-open-source');
	const { recent } = stats;
	const newCommits = recent.weeklyCommits.reduce((sum, commits) => sum + commits, 0);
	const formatMonth = (date: string) =>
		formatDateLocale(date, lang, { month: 'short', year: 'numeric', timeZone: TIME_ZONE });
	// "+0" would read as a standstill, so a number without growth, or with unknown growth, stands alone
	const growth = (added: number | null) =>
		added ? { change: `+${formatNumberLocale(added, lang)}`, changeLabel: t('overview.period') } : {};

	return (
		// The commits lead: full width, and from lg on two of three columns next to the stacked stars and forks
		<ul className="grid grid-cols-2 gap-4 lg:grid-cols-3 lg:gap-6">
			<li className="col-span-2 lg:row-span-2">
				<StatCard
					label={t('overview.commits.title')}
					value={formatNumberLocale(stats.totalCommits, lang)}
					icon={<GitCommitHorizontalIcon />}
					href={`${REPOSITORY_URL}/commits`}
					surface="primary"
					size="lg"
					{...growth(newCommits)}
				>
					<TrendBars
						values={recent.weeklyCommits}
						description={t('overview.commits.chart')}
						startLabel={formatMonth(recent.since)}
						endLabel={formatMonth(recent.until)}
					/>
				</StatCard>
			</li>
			<li>
				<StatCard
					label={t('overview.stars.title')}
					value={formatNumberLocale(stats.totalStars, lang)}
					icon={<StarIcon />}
					href={`${REPOSITORY_URL}/stargazers`}
					{...growth(recent.stars)}
				/>
			</li>
			<li>
				<StatCard
					label={t('overview.forks.title')}
					value={formatNumberLocale(stats.totalForks, lang)}
					icon={<GitForkIcon />}
					href={`${REPOSITORY_URL}/forks`}
					{...growth(recent.forks)}
				/>
			</li>
		</ul>
	);
};
