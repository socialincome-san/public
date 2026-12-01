import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Select', () => {
	storyTestsFor('/select.stories.tsx', { knownA11yIssues: ['aria-hidden-focus', 'button-name'] });
});
