import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/ContributorsCard', () => {
	storyTestsFor('/contributors-card.stories.tsx', { knownA11yIssues: ['nested-interactive'] });
});
