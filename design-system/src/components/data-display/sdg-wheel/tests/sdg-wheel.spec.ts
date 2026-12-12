import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SdgWheel', () => {
	storyTestsFor('/sdg-wheel.stories.tsx');
});
