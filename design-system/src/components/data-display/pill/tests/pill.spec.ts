import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Pill', () => {
	storyTestsFor('/pill.stories.tsx');
});
