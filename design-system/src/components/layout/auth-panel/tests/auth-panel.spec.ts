import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/AuthPanel', () => {
	storyTestsFor('/auth-panel.stories.tsx');
});
