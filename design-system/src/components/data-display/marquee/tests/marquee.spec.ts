import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Marquee', () => {
	storyTestsFor('/marquee.stories.tsx');
});
