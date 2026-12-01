import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/Alert', () => {
	storyTestsFor('/alert.stories.tsx');
});
