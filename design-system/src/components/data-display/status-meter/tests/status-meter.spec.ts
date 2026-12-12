import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Status Meter', () => {
	storyTestsFor('/status-meter.stories.tsx');
});
