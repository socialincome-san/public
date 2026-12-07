import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/ShowMoreToggle', () => {
	storyTestsFor('/show-more-toggle.stories.tsx');
});
