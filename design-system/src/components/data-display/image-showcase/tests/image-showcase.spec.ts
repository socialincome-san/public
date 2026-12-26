import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Image Showcase', () => {
	storyTestsFor('/image-showcase.stories.tsx');
});
