import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/StatusDot', () => {
	storyTestsFor('/status-dot.stories.tsx');
});
