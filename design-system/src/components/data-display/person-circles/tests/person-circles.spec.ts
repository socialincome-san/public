import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/PersonCircles', () => {
	storyTestsFor('/person-circles.stories.tsx');
});
