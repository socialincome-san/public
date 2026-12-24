import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Rounded Image', () => {
	storyTestsFor('/rounded-image.stories.tsx');
});
