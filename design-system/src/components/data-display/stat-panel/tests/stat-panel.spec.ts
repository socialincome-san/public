import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatPanel', () => {
	storyTestsFor('/stat-panel.stories.tsx');
});
