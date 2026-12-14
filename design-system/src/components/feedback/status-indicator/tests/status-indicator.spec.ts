import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/StatusIndicator', () => {
	storyTestsFor('/status-indicator.stories.tsx');
});
