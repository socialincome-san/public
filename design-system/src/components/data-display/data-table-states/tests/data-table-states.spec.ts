import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DataTableStates', () => {
	storyTestsFor('/data-table-states.stories.tsx');
});
