import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Icons/Social Icons', () => {
	storyTestsFor('/social-icons.stories.tsx');
});
