import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTableActionMenu', () => {
	storyTestsFor('/data-table-action-menu.stories.tsx');
});
