import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/ThankYouPanel', () => {
	storyTestsFor('/thank-you-panel.stories.tsx');
});
