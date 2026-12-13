import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Image Upload', () => {
	storyTestsFor('/image-upload.stories.tsx');
});
