export type GithubRepoStats = {
	totalCommits: number;
	newCommits: number;
	totalStars: number;
	totalForks: number;
	newForks: number;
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

export const EMPTY_GITHUB_REPO_STATS: GithubRepoStats = {
	totalCommits: 0,
	newCommits: 0,
	totalStars: 0,
	totalForks: 0,
	newForks: 0,
};

export const EMPTY_GITHUB_OPEN_SOURCE_ISSUES_DATA: GithubOpenSourceIssuesData = {
	issues: [],
	completedCounts: { [GITHUB_GOOD_FIRST_ISSUE_LABEL]: null, [GITHUB_HELP_WANTED_LABEL]: null },
};

export const GITHUB_CACHE_TAG = 'github';
