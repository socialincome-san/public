import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatGrid', () => {
	storyTestsFor('/stat-grid.stories.tsx');
});
