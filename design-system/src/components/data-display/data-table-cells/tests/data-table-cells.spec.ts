import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTableCells', () => {
	storyTestsFor('/data-table-cells.stories.tsx');
});
