import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTableToolbar', () => {
	storyTestsFor('/data-table-toolbar.stories.tsx');
});
