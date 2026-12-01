import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/Backstage', () => {
	storyTestsFor('/backstage.stories.tsx', { knownA11yIssues: ['nested-interactive'] });
});
