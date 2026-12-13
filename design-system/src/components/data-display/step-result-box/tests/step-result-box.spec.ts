import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StepResultBox', () => {
	storyTestsFor('/step-result-box.stories.tsx');
});
