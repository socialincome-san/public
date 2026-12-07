import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The sources of the build; tests, stories, docs and dotfiles (.DS_Store, editor swap files) are not part of it
const BUILD_SOURCES = ['src', '../design-system/src'];
const NOT_BUILT = /\.(test|stories)\.tsx?$|\.md$|\/tests\/|__screenshots__|(^|\/)\.[^/]*$/;

// The build inlines its NEXT_PUBLIC_* values
const BUILD_ENV_FILE = '.env.test';

/**
 * Written by `npm run e2e:build` after `prebuild` generated its code into src/ and before `next build`, so a change
 * during the build counts too, and moved into `.next` after it: `next build` empties `.next` except its cache.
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

// Hashes, not modification times: a regenerated but unchanged file needs no rebuild, a copy that keeps its old time does
export const describeBuildSources = () =>
	[...BUILD_SOURCES.flatMap(listFiles), ...(existsSync(BUILD_ENV_FILE) ? [BUILD_ENV_FILE] : [])]
		.sort()
		.map((file) => `${createHash('sha1').update(readFileSync(file)).digest('hex')} ${file}`)
		.join('\n');
