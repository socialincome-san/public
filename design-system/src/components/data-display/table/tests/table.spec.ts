import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Table', () => {
	storyTestsFor('/table.stories.tsx', { knownA11yIssues: ['scrollable-region-focusable'] });
});
