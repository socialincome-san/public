import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatList', () => {
	storyTestsFor('/stat-list.stories.tsx');
});
