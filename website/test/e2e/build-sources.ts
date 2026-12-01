import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The sources of the build; tests, stories, docs and dotfiles (.DS_Store, editor swap files) are not part of it
const BUILD_SOURCES = ['src', '../design-system/src'];
const NOT_BUILT = /\.(test|stories)\.tsx?$|\.md$|\/tests\/|__screenshots__|(^|\/)\.[^/]*$/;

// The build inlines its NEXT_PUBLIC_* values
const BUILD_ENV_FILE = '.env.test';

/**
 * Written by `npm run e2e:build` after `prebuild` generated its code into src/ and before `next build`, so a change
 * during the build counts too, and moved into `.next` after it: `next build` empties `.next` except its cache. The global setup compares it with the sources, so a
 * deleted file counts too.
 */
export const PENDING_BUILD_SOURCES_FILE = '.next/cache/e2e-build-sources.txt';
export const BUILD_SOURCES_FILE = '.next/e2e-build-sources.txt';

const listFiles = (directory: string): string[] =>
	readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);
		if (NOT_BUILT.test(path)) {
			return [];
		}

		return entry.isDirectory() ? listFiles(path) : [path];
	});

export const listBuildSources = () =>
	[...BUILD_SOURCES.flatMap(listFiles), ...(existsSync(BUILD_ENV_FILE) ? [BUILD_ENV_FILE] : [])].sort();
