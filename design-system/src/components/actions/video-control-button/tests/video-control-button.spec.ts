import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/VideoControlButton', () => {
	storyTestsFor('/video-control-button.stories.tsx', { knownA11yIssues: ['color-contrast'] });
});
