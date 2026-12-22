import {
	fetchGithubData,
	fetchGithubGraphql,
	GITHUB_REPOSITORY,
	GITHUB_STAR_MEDIA_TYPE,
} from '@/integrations/github/github.integration';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { now } from '@/lib/utils/now';
import {
	GITHUB_GOOD_FIRST_ISSUE_LABEL,
	GITHUB_HELP_WANTED_LABEL,
	type GithubContributor,
	type GithubIssue,
	type GithubOpenSourceIssuesData,
	type GithubPullRequestContribution,
	type GithubPullRequestContributions,
	type GithubRepoStats,
} from './github.types';

const HIDDEN_CONTRIBUTOR_LOGINS = new Set(['renovate[bot]', 'dependabot[bot]', 'Copilot']);

// Approving a dependency update is no code contribution
const DEPENDENCY_UPDATE_APPS = ['renovate', 'dependabot'];
const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const PULL_REQUEST_CONTRIBUTIONS_LIMIT = 100;
const PAGE_SIZE = 100;
// "The last 12 months" of the stats: whole weeks, so every bar of the commit chart covers seven days
const RECENT_WEEKS = 52;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

type Period = { since: Date; until: Date };

// Both searches in one request. GraphQL counts it against the hourly limit of the token, while the REST search
// allows 30 requests per minute, too few for a build that renders every person.
const PULL_REQUEST_CONTRIBUTIONS_QUERY = `
	query ($authored: String!, $reviewed: String!, $first: Int!) {
		authored: search(type: ISSUE, query: $authored, first: $first) {
			...pullRequests
		}
		reviewed: search(type: ISSUE, query: $reviewed, first: $first) {
			...pullRequests
		}
	}
	fragment pullRequests on SearchResultItemConnection {
		issueCount
		nodes {
			... on PullRequest {
				number
				title
				url
			}
		}
	}
`;

export const getOpenSourceStats = async (): Promise<Result<GithubRepoStats>> => {
	const until = now();
	const period = { since: new Date(until.getTime() - RECENT_WEEKS * WEEK_MS), until };

	const repoResult = await fetchGithubData('');
	if (!repoResult.success) {
		return resultFail(repoResult.error);
	}
	if (!isRepoResponse(repoResult.data.data)) {
		return resultFail('GitHub repository data is invalid');
	}
	const { stargazers_count: totalStars, forks_count: totalForks } = repoResult.data.data;

	const [totalCommits, weeklyCommits, recentStars, recentForks] = await Promise.all([
		countCommits(),
		loadWeeklyCommits(period),
		countRecentStars(period),
		countRecentForks(period),
	]);
	if (!totalCommits.success) {
		return resultFail(totalCommits.error);
	}
	if (!weeklyCommits.success) {
		return resultFail(weeklyCommits.error);
	}
	if (!recentForks.success) {
		return resultFail(recentForks.error);
	}

	return resultOk({
		totalCommits: totalCommits.data,
		totalStars,
		totalForks,
		recent: {
			since: period.since.toISOString(),
			until: period.until.toISOString(),
			weeklyCommits: weeklyCommits.data,
			// GitHub lists stargazers only with a token. The other numbers are still worth showing without this one.
			stars: recentStars.success ? recentStars.data : null,
			forks: recentForks.data,
		},
	});
};

export const getOpenSourceContributors = async (): Promise<Result<GithubContributor[]>> => {
	const contributors: GithubContributor[] = [];
	let page = 1;
	let hasMore = true;

	while (hasMore) {
		const result = await fetchGithubData(`/contributors?per_page=100&page=${page}`);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (isEmptyRecord(result.data.data)) {
			break;
		}
		if (!isContributorResponse(result.data.data)) {
			return resultFail('GitHub contributor data is invalid');
		}
		if (result.data.data.length === 0) {
			break;
		}

		contributors.push(
			...result.data.data
				.filter(({ login }) => !HIDDEN_CONTRIBUTOR_LOGINS.has(login))
				.map(({ id, login, avatar_url: avatarUrl, contributions: commits }) => ({
					id,
					name: login,
					commits,
					avatarUrl,
				})),
		);
		hasMore = result.data.data.length === 100;
		page++;
	}

	return resultOk(contributors.sort((left, right) => right.commits - left.commits));
};

export const getOpenSourceIssues = async (): Promise<Result<GithubOpenSourceIssuesData>> => {
	const issues: GithubIssue[] = [];
	let page = 1;
	let hasMore = true;

	while (hasMore) {
		const result = await fetchGithubData(`/issues?state=open&per_page=100&page=${page}`);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isIssueResponse(result.data.data)) {
			return resultFail('GitHub issue data is invalid');
		}
		if (result.data.data.length === 0) {
			break;
		}

		for (const issue of result.data.data.filter((item) => !item.pull_request)) {
			issues.push({
				id: issue.id,
				url: issue.html_url,
				title: issue.title,
				labels: issue.labels.map(({ name }) => name),
			});
		}
		hasMore = result.data.data.length === 100;
		page++;
	}

	const [goodFirstIssues, helpWanted] = await Promise.all([
		countCompletedIssues(GITHUB_GOOD_FIRST_ISSUE_LABEL),
		countCompletedIssues(GITHUB_HELP_WANTED_LABEL),
	]);

	return resultOk({
		issues,
		// A count that failed is left out, the open issues are still worth showing
		completedCounts: {
			[GITHUB_GOOD_FIRST_ISSUE_LABEL]: goodFirstIssues.success ? goodFirstIssues.data : null,
			[GITHUB_HELP_WANTED_LABEL]: helpWanted.success ? helpWanted.data : null,
		},
	});
};

const countCompletedIssues = async (label: string): Promise<Result<number>> => {
	let count = 0;
	let page = 1;
	let hasMore = true;

	while (hasMore) {
		const result = await fetchGithubData(
			`/issues?state=closed&labels=${encodeURIComponent(label)}&per_page=100&page=${page}`,
		);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isIssueResponse(result.data.data)) {
			return resultFail('GitHub issue data is invalid');
		}

		// Issues closed as "not planned" or as duplicates were not worked on
		count += result.data.data.filter((item) => !item.pull_request && item.state_reason === 'completed').length;
		hasMore = result.data.data.length === 100;
		page++;
	}

	return resultOk(count);
};

/**
 * The merged pull requests of this repository that the person wrote or reviewed, newest first. `total` counts all
 * of them, `items` holds the latest. A pull request the person wrote counts once, as written.
 */
export const getPullRequestContributions = async (username: string): Promise<Result<GithubPullRequestContributions>> => {
	const login = username.trim().toLowerCase();
	// The name becomes part of a search query, so anything that is no GitHub username stops here
	if (!GITHUB_USERNAME_PATTERN.test(login)) {
		return resultFail('GitHub username is invalid');
	}

	const mergedPullRequests = `repo:${GITHUB_REPOSITORY} is:pr is:merged`;
	const result = await fetchGithubGraphql(PULL_REQUEST_CONTRIBUTIONS_QUERY, {
		authored: `${mergedPullRequests} author:${login} sort:created-desc`,
		reviewed: [
			mergedPullRequests,
			`reviewed-by:${login}`,
			`-author:${login}`,
			...DEPENDENCY_UPDATE_APPS.map((app) => `-author:app/${app}`),
			'sort:created-desc',
		].join(' '),
		first: PULL_REQUEST_CONTRIBUTIONS_LIMIT,
	});
	if (!result.success) {
		return resultFail(result.error);
	}
	const { data } = result;
	if (!isRecord(data) || !isPullRequestSearch(data.authored) || !isPullRequestSearch(data.reviewed)) {
		console.error('GitHub pull request data is invalid');

		return resultFail('GitHub pull request data is invalid');
	}

	return resultOk({
		total: data.authored.issueCount + data.reviewed.issueCount,
		items: [...toPullRequestContributions(data.authored, 'author'), ...toPullRequestContributions(data.reviewed, 'reviewer')]
			// Numbers are given in the order the pull requests were opened
			.sort((left, right) => right.number - left.number)
			.slice(0, PULL_REQUEST_CONTRIBUTIONS_LIMIT),
	});
};

const countCommits = async (): Promise<Result<number>> => {
	const result = await fetchGithubData('/commits?per_page=1');
	if (!result.success) {
		return resultFail(result.error);
	}
	if (!Array.isArray(result.data.data)) {
		return resultFail('GitHub commit data is invalid');
	}

	// With one commit per page the number of the last page is the number of commits. One page has no such link.
	return resultOk(findLastPage(result.data.linkHeader) ?? result.data.data.length);
};

const findLastPage = (linkHeader: string | null): number | null => {
	const lastPage = linkHeader?.match(/[?&]page=(\d+)>; rel="last"/)?.[1];

	return lastPage ? Number.parseInt(lastPage, 10) : null;
};

const loadWeeklyCommits = async ({ since, until }: Period): Promise<Result<number[]>> => {
	const weeklyCommits = Array.from({ length: RECENT_WEEKS }, () => 0);
	// Asked in whole days: an address with the current millisecond would never repeat, so the fetch cache could not
	// answer it. The commits of the two partial days are sorted out below.
	const wholeDay = (date: Date, round: (days: number) => number) =>
		new Date(round(date.getTime() / DAY_MS) * DAY_MS).toISOString();
	const days = `since=${wholeDay(since, Math.floor)}&until=${wholeDay(until, Math.ceil)}`;
	let page = 1;
	let hasMore = true;

	while (hasMore) {
		const result = await fetchGithubData(`/commits?${days}&per_page=${PAGE_SIZE}&page=${page}`);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isCommitResponse(result.data.data)) {
			return resultFail('GitHub commit data is invalid');
		}

		for (const { commit } of result.data.data) {
			const committed = new Date(commit.committer.date);
			if (committed >= since && committed <= until) {
				const week = Math.floor((committed.getTime() - since.getTime()) / WEEK_MS);
				// A commit of the very last moment belongs to the last week, so the weeks add up to all commits
				weeklyCommits[Math.min(week, RECENT_WEEKS - 1)] += 1;
			}
		}
		hasMore = result.data.data.length === PAGE_SIZE;
		page++;
	}

	return resultOk(weeklyCommits);
};

const fetchStargazers = (page: number) =>
	fetchGithubData(`/stargazers?per_page=${PAGE_SIZE}&page=${page}`, GITHUB_STAR_MEDIA_TYPE);

const countRecentStars = async (period: Period): Promise<Result<number>> => {
	const firstPage = await fetchStargazers(1);
	if (!firstPage.success) {
		return resultFail(firstPage.error);
	}

	let newStars = 0;
	// Stargazers are listed oldest first, so the recent ones are on the last pages. The list itself says how many
	// there are: the total of the repository is cached separately and can be behind.
	let page = findLastPage(firstPage.data.linkHeader) ?? 1;
	let reachedOlder = false;

	while (page >= 1 && !reachedOlder) {
		const result = page === 1 ? firstPage : await fetchStargazers(page);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isStargazerResponse(result.data.data)) {
			return resultFail('GitHub stargazer data is invalid');
		}

		const dates = result.data.data.map(({ starred_at: starredAt }) => new Date(starredAt));
		newStars += countWithin(dates, period);
		reachedOlder = dates.some((date) => date < period.since);
		page--;
	}

	return resultOk(newStars);
};

const countRecentForks = async (period: Period): Promise<Result<number>> => {
	let newForks = 0;
	let page = 1;
	let hasMore = true;

	while (hasMore) {
		const result = await fetchGithubData(`/forks?sort=newest&per_page=${PAGE_SIZE}&page=${page}`);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isForkResponse(result.data.data)) {
			return resultFail('GitHub fork data is invalid');
		}

		const dates = result.data.data.map(({ created_at: createdAt }) => new Date(createdAt));
		newForks += countWithin(dates, period);
		// Newest first: after the first fork from before the period only older ones follow
		hasMore = dates.length === PAGE_SIZE && !dates.some((date) => date < period.since);
		page++;
	}

	return resultOk(newForks);
};

// Also bounded at the end: the clock can be pinned to the past (NEXT_PUBLIC_FIXED_TIME)
const countWithin = (dates: Date[], { since, until }: Period): number =>
	dates.filter((date) => date >= since && date <= until).length;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const isEmptyRecord = (value: unknown): boolean => isRecord(value) && Object.keys(value).length === 0;

const isRepoResponse = (value: unknown): value is { stargazers_count: number; forks_count: number } =>
	isRecord(value) && typeof value.stargazers_count === 'number' && typeof value.forks_count === 'number';

const isContributorResponse = (
	value: unknown,
): value is { id: number; login: string; avatar_url: string; contributions: number }[] =>
	Array.isArray(value) &&
	value.every(
		(item) =>
			isRecord(item) &&
			typeof item.id === 'number' &&
			typeof item.login === 'string' &&
			typeof item.avatar_url === 'string' &&
			typeof item.contributions === 'number',
	);

const isIssueResponse = (
	value: unknown,
): value is {
	id: number;
	html_url: string;
	title: string;
	labels: { name: string }[];
	pull_request?: unknown;
	state_reason?: unknown;
}[] =>
	Array.isArray(value) &&
	value.every(
		(item) =>
			isRecord(item) &&
			typeof item.id === 'number' &&
			typeof item.html_url === 'string' &&
			typeof item.title === 'string' &&
			Array.isArray(item.labels) &&
			item.labels.every((label) => isRecord(label) && typeof label.name === 'string'),
	);

const isForkResponse = (value: unknown): value is { created_at: string }[] =>
	Array.isArray(value) && value.every((item) => isRecord(item) && typeof item.created_at === 'string');

const isStargazerResponse = (value: unknown): value is { starred_at: string }[] =>
	Array.isArray(value) && value.every((item) => isRecord(item) && typeof item.starred_at === 'string');

const isCommitResponse = (value: unknown): value is { commit: { committer: { date: string } } }[] =>
	Array.isArray(value) &&
	value.every(
		(item) =>
			isRecord(item) &&
			isRecord(item.commit) &&
			isRecord(item.commit.committer) &&
			typeof item.commit.committer.date === 'string',
	);

type PullRequestSearch = { issueCount: number; nodes: unknown[] };

const isPullRequestSearch = (value: unknown): value is PullRequestSearch =>
	isRecord(value) && typeof value.issueCount === 'number' && Array.isArray(value.nodes);

const isPullRequestNode = (value: unknown): value is { number: number; title: string; url: string } =>
	isRecord(value) && typeof value.number === 'number' && typeof value.title === 'string' && typeof value.url === 'string';

const toPullRequestContributions = (
	search: PullRequestSearch,
	role: GithubPullRequestContribution['role'],
): GithubPullRequestContribution[] =>
	search.nodes.filter(isPullRequestNode).map(({ number, title, url }) => ({ number, title: title.trim(), url, role }));
