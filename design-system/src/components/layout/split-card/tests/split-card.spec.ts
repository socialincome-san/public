import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/Split Card', () => {
	storyTestsFor('/split-card.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
