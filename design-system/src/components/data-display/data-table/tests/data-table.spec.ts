import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTable', () => {
	storyTestsFor('/data-table.stories.tsx', { knownA11yIssues: ['button-name'] });
});
