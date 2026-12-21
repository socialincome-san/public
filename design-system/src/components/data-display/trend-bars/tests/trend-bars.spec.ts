import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Trend Bars', () => {
	storyTestsFor('/trend-bars.stories.tsx');
});
