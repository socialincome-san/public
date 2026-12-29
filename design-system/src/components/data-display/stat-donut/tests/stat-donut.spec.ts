import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatDonut', () => {
	storyTestsFor('/stat-donut.stories.tsx');
});
