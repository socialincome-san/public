import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// The sources of the build; tests, stories, docs and dotfiles (.DS_Store, editor swap files) are not part of it
const BUILD_SOURCES = ['src', '../design-system/src'];
const NOT_BUILT = /\.(test|stories)\.tsx?$|\.md$|\/tests\/|__screenshots__|(^|\/)\.[^/]*$/;

/** Written by `npm run e2e:build`: the global setup compares it with the sources, so a deleted file counts too. */
export const BUILD_SOURCES_FILE = '.next/e2e-build-sources.txt';

const listFiles = (directory: string): string[] =>
	readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);
		if (NOT_BUILT.test(path)) {
			return [];
		}

		return entry.isDirectory() ? listFiles(path) : [path];
	});

export const listBuildSources = () => BUILD_SOURCES.flatMap(listFiles).sort();
