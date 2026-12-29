import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/LoadingOverlay', () => {
	storyTestsFor('/loading-overlay.stories.tsx');
});
