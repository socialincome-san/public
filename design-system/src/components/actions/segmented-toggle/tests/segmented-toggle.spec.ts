import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/SegmentedToggle', () => {
	storyTestsFor('/segmented-toggle.stories.tsx');
});
