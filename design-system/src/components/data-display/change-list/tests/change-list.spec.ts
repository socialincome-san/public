import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Change List', () => {
	storyTestsFor('/change-list.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
