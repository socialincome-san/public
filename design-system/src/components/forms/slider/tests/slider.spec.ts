import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Slider', () => {
	storyTestsFor('/slider.stories.tsx', { knownA11yIssues: ['aria-input-field-name'] });
});
