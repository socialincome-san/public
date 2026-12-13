import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/SplitSection', () => {
	storyTestsFor('/split-section.stories.tsx');
});
