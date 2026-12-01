import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/CommunityPanel', () => {
	storyTestsFor('/community-panel.stories.tsx', { knownA11yIssues: ['nested-interactive'] });
});
