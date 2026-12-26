import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatProgress', () => {
	storyTestsFor('/stat-progress.stories.tsx');
});
