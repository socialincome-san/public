import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Amount Field', () => {
	storyTestsFor('/amount-field.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
