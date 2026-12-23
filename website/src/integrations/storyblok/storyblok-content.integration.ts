import { resultFail, resultOk, type Result } from '@/lib/result';
import {
	apiPlugin,
	StoryblokClient,
	storyblokInit,
	type ISbResult,
	type ISbStoriesParams,
	type StoryblokClient as StoryblokClientType,
} from '@storyblok/js';
import { createStoryblokFixtureClient } from './storyblok-fixture.integration';

export type StoryblokContentClient = Pick<StoryblokClientType, 'get' | 'getAll'>;

let storyblokApi: StoryblokContentClient | undefined;

export const fetchStoryblokStory = async <T>(slug: string, params: ISbStoriesParams): Promise<Result<T>> => {
	try {
		const response = await getStoryblokContentClient().get(`cdn/stories/${slug}`, await withLatestContentVersion(params));
		const data: unknown = response.data;
		if (!isStoryResponse<T>(data)) {
			return resultFail('Storyblok returned an invalid story response');
		}

		return resultOk(data.story);
	} catch (error) {
		const status = getErrorStatus(error);
		// A missing story is an expected outcome (unknown slugs, folders without a story), not an error
		if (status !== 404) {
			console.error('Could not fetch Storyblok story', { slug, error });
		}

		return resultFail('Could not fetch Storyblok story', status);
	}
};

export const fetchStoryblokStories = async <T>(params: ISbStoriesParams): Promise<Result<T[]>> => {
	try {
		const stories: unknown = await getStoryblokContentClient().getAll('cdn/stories', await withLatestContentVersion(params));
		if (!isExpectedArray<T>(stories)) {
			return resultFail('Storyblok returned an invalid stories response');
		}

		return resultOk(stories);
	} catch (error) {
		console.error('Could not fetch Storyblok stories', { error });

		return resultFail('Could not fetch Storyblok stories', getErrorStatus(error));
	}
};

export const fetchStoryblokStoriesPage = async <T>(
	params: ISbStoriesParams,
): Promise<Result<{ stories: T[]; total: number }>> => {
	try {
		const response = await getStoryblokContentClient().get('cdn/stories', await withLatestContentVersion(params));
		const data: unknown = response.data;
		if (!isStoriesPageResponse<T>(data) || typeof response.total !== 'number') {
			return resultFail('Storyblok returned an invalid stories response');
		}

		return resultOk({ stories: data.stories, total: response.total });
	} catch (error) {
		console.error('Could not fetch Storyblok stories page', { error });

		return resultFail('Could not fetch Storyblok stories', getErrorStatus(error));
	}
};

export const fetchPublishedStoryblokArticles = async <T>(params: ISbStoriesParams): Promise<Result<T[]>> => {
	if (process.env.E2E_STORYBLOK_MOCK === '1') {
		return fetchStoryblokStories<T>(params);
	}

	try {
		const accessToken = process.env.STORYBLOK_PREVIEW_TOKEN;
		if (!accessToken) {
			return resultFail('Storyblok preview token is not configured');
		}

		const client = createIsolatedStoryblokClient('journal-rss', accessToken);
		const firstResponse = await client.get('cdn/stories', {
			...params,
			page: 1,
			cv: Date.now(),
		});
		const firstPage = getStoriesPage<T>(firstResponse);
		if (!firstPage) {
			return resultFail('Storyblok returned an invalid published articles response');
		}

		const perPage = firstResponse.perPage > 0 ? firstResponse.perPage : (params.per_page ?? firstPage.stories.length ?? 1);
		const pageCount = firstResponse.total > 0 ? Math.ceil(firstResponse.total / perPage) : 1;
		const stories = [...firstPage.stories];
		for (let page = 2; page <= pageCount; page += 1) {
			const response = await client.get('cdn/stories', {
				...params,
				page,
				cv: firstPage.cv,
			});
			const result = getStoriesPage<T>(response);
			if (!result) {
				return resultFail('Storyblok returned an invalid published articles response');
			}
			stories.push(...result.stories);
		}

		return resultOk(stories);
	} catch (error) {
		console.error('Could not fetch published Storyblok articles', { error });

		return resultFail('Could not fetch published Storyblok articles', getErrorStatus(error));
	}
};

// The proxy waits for this read on the first request of a server instance
const LATEST_LINKS_TIMEOUT_SECONDS = 3;

/** Reads the links as they are published right now. */
export const fetchLatestPublishedStoryblokLinks = async <T>(params: ISbStoriesParams): Promise<Result<T[]>> => {
	if (process.env.E2E_STORYBLOK_MOCK === '1') {
		return fetchStoryblokLinks<T>(params);
	}

	try {
		const accessToken = process.env.STORYBLOK_PREVIEW_TOKEN;
		if (!accessToken) {
			return resultFail('Storyblok preview token is not configured');
		}

		const client = createIsolatedStoryblokClient('published-links', accessToken, LATEST_LINKS_TIMEOUT_SECONDS);
		const links: unknown = await client.getAll('cdn/links', {
			...params,
			version: 'published',
			per_page: 1000,
			cv: Date.now(),
		});
		if (!isExpectedArray<T>(links)) {
			return resultFail('Storyblok returned an invalid links response');
		}

		return resultOk(links);
	} catch (error) {
		console.error('Could not fetch the latest Storyblok links', { error });

		return resultFail('Could not fetch Storyblok links', getErrorStatus(error));
	}
};

export const fetchStoryblokDatasourceEntries = async <T>(params: ISbStoriesParams): Promise<Result<T[]>> => {
	try {
		const entries: unknown = await getStoryblokContentClient().getAll(
			'cdn/datasource_entries',
			await withLatestContentVersion(params),
		);
		if (!isExpectedArray<T>(entries)) {
			return resultFail('Storyblok returned an invalid datasource response');
		}

		return resultOk(entries);
	} catch (error) {
		console.error('Could not fetch Storyblok datasource entries', { error });

		return resultFail('Could not fetch Storyblok datasource entries', getErrorStatus(error));
	}
};

export const fetchStoryblokLinks = async <T>(params: ISbStoriesParams): Promise<Result<T[]>> => {
	try {
		const links: unknown = await getStoryblokContentClient().getAll('cdn/links', await withLatestContentVersion(params));
		if (!isExpectedArray<T>(links)) {
			return resultFail('Storyblok returned an invalid links response');
		}

		return resultOk(links);
	} catch (error) {
		console.error('Could not fetch Storyblok links', { error });

		return resultFail('Could not fetch Storyblok links', getErrorStatus(error));
	}
};

// Storyblok's SDK keeps the latest content version in module-global state keyed by token. A namespaced
// token, restored on the wire, keeps these reads apart from the shared application client.
const createIsolatedStoryblokClient = (namespace: string, accessToken: string, timeoutSeconds?: number) =>
	new StoryblokClient({
		accessToken: `${namespace}:${accessToken}`,
		cache: { type: 'none', cv: 'manual' },
		...(timeoutSeconds ? { timeout: timeoutSeconds } : {}),
		...(process.env.STORYBLOK_API_ENDPOINT ? { endpoint: process.env.STORYBLOK_API_ENDPOINT } : {}),
		fetch: async (input, options) => {
			const requestUrl = toRequestUrl(input);
			requestUrl.searchParams.set('token', accessToken);

			return fetch(requestUrl, options);
		},
	});

const getStoryblokContentClient = (): StoryblokContentClient => {
	if (storyblokApi) {
		return storyblokApi;
	}

	if (process.env.E2E_STORYBLOK_MOCK === '1') {
		storyblokApi = createStoryblokFixtureClient();

		return storyblokApi;
	}

	// Not the default `cv: 'auto'`: a warm instance keeps requesting the content version it saw first and caches
	// old content again after a publish. `withLatestContentVersion` sets the cv instead.
	const result = storyblokInit({
		accessToken: process.env.STORYBLOK_PREVIEW_TOKEN,
		use: [apiPlugin],
		apiOptions: { cache: { type: 'none', cv: 'manual' } },
	});
	if (!result.storyblokApi) {
		throw new Error('Failed to initialize Storyblok API client');
	}

	storyblokApi = result.storyblokApi;

	return storyblokApi;
};

// Storyblok's CDN only caches requests with a cv, and its rate limit counts every uncached one. The latest cv is
// looked up at most this often per instance. Keep it well below the webhook's second revalidation (api/revalidate),
// which replaces pages rendered with the cv from before a publish.
const CONTENT_VERSION_MAX_AGE_MS = 5_000;

let latestContentVersion: { fetchedAt: number; cv: Promise<number | undefined> } | undefined;

const withLatestContentVersion = async (params: ISbStoriesParams): Promise<ISbStoriesParams> => {
	if (process.env.E2E_STORYBLOK_MOCK === '1' || params.version === 'draft') {
		return params;
	}

	const now = Date.now();
	if (!latestContentVersion || now - latestContentVersion.fetchedAt > CONTENT_VERSION_MAX_AGE_MS) {
		const previousCv = latestContentVersion?.cv;
		// The lookup fails mostly when the rate limit is hit, where reads without a cv would make it worse
		latestContentVersion = {
			fetchedAt: now,
			cv: fetchLatestContentVersion().then(async (cv) => cv ?? (await previousCv)),
		};
	}
	const cv = await latestContentVersion.cv;

	return cv === undefined ? params : { ...params, cv };
};

// Without a cv, Storyblok still answers with the latest content, only uncached
const fetchLatestContentVersion = async (): Promise<number | undefined> => {
	try {
		const response = await getStoryblokContentClient().get('cdn/spaces/me');
		const data: unknown = response.data;

		return isRecord(data) && isRecord(data.space) && typeof data.space.version === 'number' ? data.space.version : undefined;
	} catch (error) {
		console.error('Could not fetch the Storyblok content version', { error });

		return undefined;
	}
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const toRequestUrl = (input: RequestInfo | URL): URL => {
	if (typeof input === 'string') {
		return new URL(input);
	}
	if (input instanceof URL) {
		return new URL(input.href);
	}

	return new URL(input.url);
};

const isExpectedValue = <T>(value: unknown): value is T => value !== undefined;

const isExpectedArray = <T>(value: unknown): value is T[] => Array.isArray(value) && value.every(isExpectedValue<T>);

const isStoryResponse = <T>(value: unknown): value is { story: T } =>
	isRecord(value) && 'story' in value && isExpectedValue<T>(value.story);

const isStoriesPageResponse = <T>(value: unknown): value is { stories: T[] } =>
	isRecord(value) && isExpectedArray<T>(value.stories);

const getStoriesPage = <T>(response: ISbResult): { stories: T[]; cv: number } | undefined => {
	if (!isRecord(response.data) || !isExpectedArray<T>(response.data.stories) || typeof response.data.cv !== 'number') {
		return undefined;
	}

	return { stories: response.data.stories, cv: response.data.cv };
};

const getErrorStatus = (error: unknown): number | undefined => {
	if (!isRecord(error) || typeof error.status !== 'number') {
		return undefined;
	}

	return error.status;
};
