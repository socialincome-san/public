import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Banner', () => {
	storyTestsFor('/banner.stories.tsx');
});
