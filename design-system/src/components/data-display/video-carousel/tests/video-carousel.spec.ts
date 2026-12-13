import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Video Carousel', () => {
	storyTestsFor('/video-carousel.stories.tsx');
});
