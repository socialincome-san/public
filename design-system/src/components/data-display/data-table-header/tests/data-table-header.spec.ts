import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTableHeader', () => {
	storyTestsFor('/data-table-header.stories.tsx');
});
