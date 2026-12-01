import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/Alert', () => {
	storyTestsFor('/alert.stories.tsx', { knownA11yIssues: ['scrollable-region-focusable'] });
});
