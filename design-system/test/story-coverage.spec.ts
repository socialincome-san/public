import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { storyImportPaths } from './helpers/playwright';

test('every story file has a spec', () => {
	const missing = storyImportPaths().flatMap((importPath) => {
		const specPath = importPath.replace(/\/([^/]+)\.stories\.tsx$/, '/tests/$1.spec.ts');
		if (specPath === importPath) {
			return [importPath];
		}

		return existsSync(join(process.cwd(), specPath.replace(/^\.\//, ''))) ? [] : [`${importPath} -> ${specPath}`];
	});

	expect(missing).toEqual([]);
});
