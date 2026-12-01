import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Icons/Custom Icons', () => {
	storyTestsFor('/custom-icons.stories.tsx');
});
