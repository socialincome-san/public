import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Breakdown List', () => {
	storyTestsFor('/breakdown-list.stories.tsx');
});
