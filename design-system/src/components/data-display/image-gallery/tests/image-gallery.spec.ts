import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Image Gallery', () => {
	storyTestsFor('/image-gallery.stories.tsx');
});
