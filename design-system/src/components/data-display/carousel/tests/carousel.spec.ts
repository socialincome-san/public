import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Carousel', () => {
	storyTestsFor('/carousel.stories.tsx');
});
