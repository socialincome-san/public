export type GithubRepoStats = {
	totalCommits: number;
	totalStars: number;
	totalForks: number;
	/** What the last 52 weeks added */
	recent: {
		/** ISO dates the 52 weeks start and end at */
		since: string;
		until: string;
		/** Commits per week, oldest week first. Their sum is the number of new commits */
		weeklyCommits: number[];
		/** null when GitHub did not return the stargazers */
		stars: number | null;
		forks: number;
	};
};

export type GithubContributor = {
	id: number;
	name: string;
	commits: number;
	avatarUrl: string;
};

export type GithubIssue = {
	id: number;
	url: string;
	title: string;
	labels: string[];
};

// Lower case: GitHub compares label names without regard to case
export const GITHUB_GOOD_FIRST_ISSUE_LABEL = 'good first issue';
export const GITHUB_HELP_WANTED_LABEL = 'help wanted';

export type GithubFeaturedLabel = typeof GITHUB_GOOD_FIRST_ISSUE_LABEL | typeof GITHUB_HELP_WANTED_LABEL;

export type GithubOpenSourceIssuesData = {
	/** Open issues */
	issues: GithubIssue[];
	/** Issues that carried the label and were closed as completed, null when GitHub did not return the count */
	completedCounts: Record<GithubFeaturedLabel, number | null>;
};

export type GithubPullRequestContribution = {
	number: number;
	title: string;
	url: string;
	role: 'author' | 'reviewer';
};

export type GithubPullRequestContributions = {
	// All merged pull requests the person wrote or reviewed; `items` holds only the latest of them
	total: number;
	items: GithubPullRequestContribution[];
};

export const EMPTY_GITHUB_OPEN_SOURCE_ISSUES_DATA: GithubOpenSourceIssuesData = {
	issues: [],
	completedCounts: { [GITHUB_GOOD_FIRST_ISSUE_LABEL]: null, [GITHUB_HELP_WANTED_LABEL]: null },
};

export const GITHUB_CACHE_TAG = 'github';
