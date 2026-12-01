import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Badge', () => {
	storyTestsFor('/badge.stories.tsx');
});
