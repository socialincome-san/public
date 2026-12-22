import { resultFail, resultOk, type Result } from '@/lib/result';

const OWNER = 'socialincome-san';
const REPO = 'public';
const API_ROOT = 'https://api.github.com';
const API_BASE = `${API_ROOT}/repos/${OWNER}/${REPO}`;
const GITHUB_REVALIDATE_SECONDS = 60 * 60 * 24;
// GraphQL reports errors such as a used up rate limit with status 200, which Next.js caches like a success. The
// short lifetime keeps such an answer from sticking for a day.
const GRAPHQL_REVALIDATE_SECONDS = 60 * 60;
// A slow GitHub must not hold up the page that asks
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ERROR_DETAILS_LENGTH = 200;

// For search qualifiers such as `repo:`
export const GITHUB_REPOSITORY = `${OWNER}/${REPO}`;

type GithubResponse = {
	data: unknown;
	linkHeader: string | null;
};

// Lists stargazers together with the time each of them starred
export const GITHUB_STAR_MEDIA_TYPE = 'application/vnd.github.star+json';

export const fetchGithubData = async (
	path: string,
	accept = 'application/vnd.github+json',
): Promise<Result<GithubResponse>> => {
	const headers: Record<string, string> = {
		Accept: accept,
	};

	if (process.env.GITHUB_PAT) {
		headers.Authorization = `Bearer ${process.env.GITHUB_PAT}`;
	}

	try {
		const response = await fetch(`${API_BASE}${path}`, {
			headers,
			next: { revalidate: GITHUB_REVALIDATE_SECONDS },
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
		if (!response.ok) {
			const details = await response.text();
			console.error('GitHub API request failed', {
				path,
				status: response.status,
				details: details.slice(0, MAX_ERROR_DETAILS_LENGTH),
			});

			if (isRateLimitResponse(response.status, response.headers, details)) {
				return resultFail('GitHub API rate limit exceeded');
			}
			if (response.status === 403) {
				return resultFail('GitHub API request forbidden');
			}
			if (response.status === 404) {
				return resultFail('GitHub repository not found');
			}

			return resultFail('GitHub API request failed');
		}

		const data: unknown = await response.json();

		return resultOk({
			data,
			linkHeader: response.headers.get('link'),
		});
	} catch (error) {
		console.error('Could not fetch GitHub data', { path, error });

		return resultFail('Could not fetch GitHub data');
	}
};

/**
 * Runs a GraphQL query and returns its `data`. Unlike the REST API, GraphQL only answers with a token, so without
 * `GITHUB_PAT` this fails without asking GitHub.
 */
export const fetchGithubGraphql = async (
	query: string,
	variables: Record<string, string | number>,
): Promise<Result<unknown>> => {
	const token = process.env.GITHUB_PAT;
	if (!token) {
		console.warn('GITHUB_PAT is not set, skipping the GitHub GraphQL request');

		return resultFail('GitHub token is missing');
	}

	try {
		const response = await fetch(`${API_ROOT}/graphql`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ query, variables }),
			next: { revalidate: GRAPHQL_REVALIDATE_SECONDS },
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
		if (!response.ok) {
			const details = await response.text();
			console.error('GitHub GraphQL request failed', {
				status: response.status,
				details: details.slice(0, MAX_ERROR_DETAILS_LENGTH),
			});

			return resultFail(
				isRateLimitResponse(response.status, response.headers, details)
					? 'GitHub API rate limit exceeded'
					: 'GitHub API request failed',
			);
		}

		const body: unknown = await response.json();
		if (!isGraphqlSuccess(body)) {
			console.error('GitHub GraphQL request returned errors', {
				details: JSON.stringify(body).slice(0, MAX_ERROR_DETAILS_LENGTH),
			});

			return resultFail('GitHub API request failed');
		}

		return resultOk(body.data);
	} catch (error) {
		console.error('Could not fetch GitHub data', { error });

		return resultFail('Could not fetch GitHub data');
	}
};

const isGraphqlSuccess = (value: unknown): value is { data: unknown } =>
	typeof value === 'object' &&
	value !== null &&
	'data' in value &&
	value.data !== null &&
	value.data !== undefined &&
	!('errors' in value);

const isRateLimitResponse = (status: number, headers: Headers, details: string): boolean => {
	if (status === 429) {
		return true;
	}
	if (status !== 403) {
		return false;
	}

	return (
		headers.get('x-ratelimit-remaining') === '0' ||
		headers.has('retry-after') ||
		details.toLowerCase().includes('rate limit')
	);
};
