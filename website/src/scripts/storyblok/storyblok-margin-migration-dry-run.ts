import {
	exportAndRunStoryblokMarginMigration,
	fetchStoryblokReadOnly,
	resolveSafeOutputDirectory,
	type StoryblokReadOnlyClient,
	type StoryblokStorySummary,
	writeStoryblokMarginMigrationOutput,
} from '@/lib/storyblok/storyblok-margin-migration-export';
import { tmpdir } from 'os';
import { join } from 'path';

const managementEndpoint = 'https://mapi.storyblok.com/v1';

const getOptionalEnvironment = (name: string): string | undefined => {
	const value = process.env[name]?.trim();
	if (!value) {
		return undefined;
	}

	return value;
};

const getRequiredEnvironment = (name: string): string => {
	const value = getOptionalEnvironment(name);
	if (!value) {
		throw new Error(`Missing ${name}.`);
	}

	return value;
};

const cdnEndpoint = getOptionalEnvironment('STORYBLOK_CDN_ENDPOINT') ?? 'https://api.storyblok.com/v2';

const requestManagement = async (path: string): Promise<{ body: unknown; headers: Headers }> => {
	const response = await fetchStoryblokReadOnly(`${managementEndpoint}${path}`, {
		headers: { Authorization: getRequiredEnvironment('STORYBLOK_MANAGEMENT_TOKEN') },
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) {
		throw new Error(`Storyblok read request failed with status ${response.status}.`);
	}

	return { body: await response.json(), headers: response.headers };
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const readStories = (body: unknown): Record<string, unknown>[] => {
	if (!isRecord(body) || !Array.isArray(body.stories) || !body.stories.every(isRecord)) {
		throw new Error('Storyblok returned an invalid stories page.');
	}

	return body.stories;
};

const toSummary = (story: Record<string, unknown>): StoryblokStorySummary => {
	if (typeof story.id !== 'number') {
		throw new Error('Storyblok returned a story without a numeric id.');
	}
	if (typeof story.uuid !== 'string' || !story.uuid.trim()) {
		throw new Error('Storyblok returned a story without a valid UUID.');
	}
	if (typeof story.slug !== 'string' || !story.slug.trim()) {
		throw new Error('Storyblok returned a story without a valid slug.');
	}
	if (typeof story.published !== 'boolean' || typeof story.unpublished_changes !== 'boolean') {
		throw new Error(`Storyblok returned story ${story.id} without boolean published flags.`);
	}

	return {
		id: story.id,
		uuid: story.uuid,
		slug: story.slug,
		...(typeof story.full_slug === 'string' ? { fullSlug: story.full_slug } : {}),
		...(typeof story.name === 'string' ? { name: story.name } : {}),
		isPublished: story.published,
		hasUnpublishedChanges: story.unpublished_changes,
	};
};

const createClient = (spaceId: string): StoryblokReadOnlyClient => ({
	getEnabledLanguages: async () => {
		const { body } = await requestManagement(`/spaces/${spaceId}`);
		if (!isRecord(body) || !isRecord(body.space) || !Array.isArray(body.space.languages)) {
			throw new Error('Storyblok space response did not contain a valid languages list.');
		}
		const languages = body.space.languages.flatMap((language) =>
			isRecord(language) && typeof language.code === 'string' ? [language.code] : [],
		);
		if (languages.length !== body.space.languages.length) {
			throw new Error('Storyblok space response contained an invalid language entry.');
		}

		return languages;
	},
	listStories: async (page, perPage) => {
		const { body, headers } = await requestManagement(
			`/spaces/${spaceId}/stories/?page=${page}&per_page=${perPage}&sort_by=id:asc`,
		);
		const headerTotal = Number(headers.get('total'));
		const headerPerPage = Number(headers.get('per_page'));
		if (!Number.isInteger(headerTotal) || !Number.isInteger(headerPerPage)) {
			throw new Error('Storyblok pagination headers did not contain valid total and per_page values.');
		}
		if (headerPerPage !== perPage) {
			throw new Error('Storyblok pagination headers returned an unexpected per_page value.');
		}

		return {
			stories: readStories(body).map(toSummary),
			total: headerTotal,
			responsePerPage: headerPerPage,
		};
	},
	getStoryDraft: async (summary) => {
		const { body } = await requestManagement(`/spaces/${spaceId}/stories/${summary.id}`);
		if (!isRecord(body) || !isRecord(body.story)) {
			throw new Error(`Storyblok did not return a valid story object for story ${summary.id}.`);
		}
		const story = body.story;
		if (typeof story.id !== 'number' || typeof story.uuid !== 'string') {
			throw new Error(`Storyblok did not return an id and UUID for story ${summary.id}.`);
		}

		return {
			story,
			metadata: {
				storyId: story.id,
				uuid: story.uuid,
				...(typeof story.slug === 'string' ? { slug: story.slug } : {}),
				...(typeof story.full_slug === 'string' ? { fullSlug: story.full_slug } : {}),
				...(typeof story.published === 'boolean' ? { isPublished: story.published } : {}),
				...(typeof story.unpublished_changes === 'boolean' ? { hasUnpublishedChanges: story.unpublished_changes } : {}),
			},
		};
	},
	getPublishedStory: async (summary) => {
		const cdnToken = getOptionalEnvironment('STORYBLOK_PREVIEW_TOKEN') ?? getOptionalEnvironment('STORYBLOK_PUBLIC_TOKEN');
		if (!cdnToken) {
			return null;
		}

		const response = await fetchStoryblokReadOnly(
			`${cdnEndpoint}/cdn/stories/${summary.id}?version=published&token=${cdnToken}`,
			{ signal: AbortSignal.timeout(30_000) },
		);
		if (response.status === 404) {
			return null;
		}
		if (!response.ok) {
			throw new Error(`Storyblok CDN read request failed with status ${response.status}.`);
		}
		const body: unknown = await response.json();
		if (!isRecord(body) || !isRecord(body.story)) {
			throw new Error(`Storyblok CDN returned an invalid story for story ${summary.id}.`);
		}
		const story = body.story;

		return {
			story,
			metadata: {
				storyId: typeof story.id === 'number' ? story.id : summary.id,
				uuid: typeof story.uuid === 'string' ? story.uuid : summary.uuid,
				slug: typeof story.slug === 'string' ? story.slug : summary.slug,
				...(typeof story.full_slug === 'string' ? { fullSlug: story.full_slug } : {}),
			},
		};
	},
});

const parseLanguages = (): string[] | undefined => {
	const raw = getOptionalEnvironment('STORYBLOK_MARGIN_MIGRATION_LANGUAGES');
	if (!raw) {
		return undefined;
	}
	const languages = raw
		.split(',')
		.map((language) => language.trim())
		.filter(Boolean);
	if (languages.length === 0) {
		throw new Error('STORYBLOK_MARGIN_MIGRATION_LANGUAGES was provided but contained no valid languages.');
	}

	return languages;
};

const main = async (): Promise<void> => {
	if (process.env.STORYBLOK_MARGIN_MIGRATION_ALLOW_LIVE_READ !== '1') {
		throw new Error('Live reads are disabled. Set STORYBLOK_MARGIN_MIGRATION_ALLOW_LIVE_READ=1 explicitly.');
	}
	if (process.env.STORYBLOK_MARGIN_MIGRATION_COVERAGE_CONFIRMED !== '1') {
		throw new Error(
			'Coverage is not proven automatically. Confirm the space language matrix and publication semantics before running live reads.',
		);
	}

	const outputDirectory =
		getOptionalEnvironment('STORYBLOK_MARGIN_MIGRATION_OUTPUT_DIR') ??
		join(tmpdir(), `storyblok-margin-migration-${new Date().toISOString().replaceAll(':', '-')}`);
	const safeOutputDirectory = resolveSafeOutputDirectory(outputDirectory, process.cwd());
	const runId = safeOutputDirectory.split('/').at(-1) ?? 'storyblok-margin-migration';
	const result = await exportAndRunStoryblokMarginMigration({
		client: createClient(getRequiredEnvironment('STORYBLOK_SPACE_ID')),
		languages: parseLanguages(),
		runId,
	});

	await writeStoryblokMarginMigrationOutput(result, safeOutputDirectory);
	process.stdout.write(`Storyblok read-only dry run completed. Reports written to ${safeOutputDirectory}.\n`);
};

main().catch((error: unknown) => {
	process.stderr.write(`${error instanceof Error ? error.message : 'Storyblok dry run failed.'}\n`);
	process.exitCode = 1;
});
