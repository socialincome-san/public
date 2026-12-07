import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/FallbackPage', () => {
	storyTestsFor('/fallback-page.stories.tsx');
});
