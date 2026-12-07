import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Task Card Grid', () => {
	storyTestsFor('/task-card-grid.stories.tsx');
});
