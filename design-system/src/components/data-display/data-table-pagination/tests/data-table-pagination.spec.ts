import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTablePagination', () => {
	storyTestsFor('/data-table-pagination.stories.tsx', { knownA11yIssues: ['button-name'] });
});
