import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Teaser Carousel', () => {
	storyTestsFor('/teaser-carousel.stories.tsx');
});
