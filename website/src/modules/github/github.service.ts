import { fetchGithubData, fetchGithubGraphql, GITHUB_REPOSITORY } from '@/integrations/github/github.integration';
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

// GitHub marks the account of an app with this ending, e.g. "vercel[bot]". Copilot commits without it
const BOT_LOGIN_SUFFIX = '[bot]';
const HIDDEN_CONTRIBUTOR_LOGINS = new Set(['Copilot']);

const isHiddenContributor = (login: string) => login.endsWith(BOT_LOGIN_SUFFIX) || HIDDEN_CONTRIBUTOR_LOGINS.has(login);

// Approving a dependency update is no code contribution
const DEPENDENCY_UPDATE_APPS = ['renovate', 'dependabot'];
const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const PULL_REQUEST_CONTRIBUTIONS_LIMIT = 100;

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
	const repoResult = await fetchGithubData('');
	if (!repoResult.success) {
		return resultFail(repoResult.error);
	}
	if (!isRepoResponse(repoResult.data.data)) {
		return resultFail('GitHub repository data is invalid');
	}

	const [commitsResult, forksResult] = await Promise.all([loadCommitStats(), countRecentForks()]);
	if (!commitsResult.success) {
		return resultFail(commitsResult.error);
	}
	if (!forksResult.success) {
		return resultFail(forksResult.error);
	}

	return resultOk({
		...commitsResult.data,
		totalStars: repoResult.data.data.stargazers_count,
		totalForks: repoResult.data.data.forks_count,
		newForks: forksResult.data,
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
				.filter(({ login }) => !isHiddenContributor(login))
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

const loadCommitStats = async (): Promise<Result<{ totalCommits: number; newCommits: number }>> => {
	const endDate = now().toISOString();
	const startDate = now();
	startDate.setDate(startDate.getDate() - 30);

	const recentResult = await fetchGithubData(`/commits?since=${startDate.toISOString()}&until=${endDate}`);
	if (!recentResult.success) {
		return resultFail(recentResult.error);
	}
	if (!Array.isArray(recentResult.data.data)) {
		return resultFail('GitHub commit data is invalid');
	}

	const totalResult = await fetchGithubData('/commits?per_page=1');
	if (!totalResult.success) {
		return resultFail(totalResult.error);
	}

	const lastPage = totalResult.data.linkHeader?.match(/&page=(\d+)>; rel="last"/)?.[1];

	return resultOk({
		totalCommits: lastPage ? Number.parseInt(lastPage, 10) : 1,
		newCommits: recentResult.data.data.length,
	});
};

const countRecentForks = async (): Promise<Result<number>> => {
	const since = now();
	since.setDate(since.getDate() - 30);

	let newForks = 0;
	let page = 1;
	let hasMore = true;
	while (hasMore) {
		const result = await fetchGithubData(`/forks?per_page=100&page=${page}`);
		if (!result.success) {
			return resultFail(result.error);
		}
		if (!isForkResponse(result.data.data)) {
			return resultFail('GitHub fork data is invalid');
		}

		newForks += result.data.data.filter(({ created_at: createdAt }) => new Date(createdAt) >= since).length;
		hasMore = result.data.data.length === 100;
		page++;
	}

	return resultOk(newForks);
};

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
