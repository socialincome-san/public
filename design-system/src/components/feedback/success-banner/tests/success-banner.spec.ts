import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/SuccessBanner', () => {
	storyTestsFor('/success-banner.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
