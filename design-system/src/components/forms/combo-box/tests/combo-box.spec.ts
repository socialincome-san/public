import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Combobox', () => {
	storyTestsFor('/combo-box.stories.tsx', { knownA11yIssues: ['button-name'] });
});
