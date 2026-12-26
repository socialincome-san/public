import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatusCard', () => {
	storyTestsFor('/status-card.stories.tsx');
});
