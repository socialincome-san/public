import { expect, test } from '@playwright/test';
import { existsSync, globSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { packageDir, storyEntries } from './helpers/playwright';

// importPath is relative to the package: ./src/<group>/<name>/<name>.stories.tsx
const storyDir = (importPath: string) => dirname(importPath.replace(/^\.\//, ''));

test('every story file has a spec', () => {
	const importPaths = [...new Set(storyEntries().map((entry) => entry.importPath))];
	const missing = importPaths.flatMap((importPath) => {
		const specPath = importPath.replace(/\/([^/]+)\.stories\.tsx$/, '/tests/$1.spec.ts');
		if (specPath === importPath) {
			return [importPath];
		}

		return existsSync(join(packageDir, specPath)) ? [] : [`${importPath} -> ${specPath}`];
	});

	expect(missing).toEqual([]);
});

// Playwright never deletes the screenshot of a renamed or removed story
test('every screenshot belongs to a story next to it', () => {
	const orphans = globSync('src/**/tests/__screenshots__/*.png', { cwd: packageDir }).filter((file) => {
		const name = basename(file, '.png');
		const dir = dirname(dirname(dirname(file)));

		// Interaction tests add a suffix to the story id, e.g. `<story id>-open`
		return !storyEntries().some(
			(story) => storyDir(story.importPath) === dir && (name === story.id || name.startsWith(`${story.id}-`)),
		);
	});

	expect(orphans).toEqual([]);
});
