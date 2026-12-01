import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Amount Display', () => {
	storyTestsFor('/amount-display.stories.tsx');
});
