import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/AppLoadingSkeleton', () => {
	storyTestsFor('/app-loading-skeleton.stories.tsx');
});
