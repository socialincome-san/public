import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/StepIndicator', () => {
	storyTestsFor('/step-indicator.stories.tsx');
});
