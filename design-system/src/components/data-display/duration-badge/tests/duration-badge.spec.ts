import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Duration Badge', () => {
	storyTestsFor('/duration-badge.stories.tsx');
});
