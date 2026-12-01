import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Amount Slider', () => {
	storyTestsFor('/amount-slider.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
