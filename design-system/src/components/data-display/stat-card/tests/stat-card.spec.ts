import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Stat Card', () => {
	storyTestsFor('/stat-card.stories.tsx');
});
