import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/Progress', () => {
	storyTestsFor('/progress.stories.tsx');
});
