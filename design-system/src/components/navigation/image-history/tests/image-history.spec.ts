import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/Image History', () => {
	storyTestsFor('/image-history.stories.tsx');
});
