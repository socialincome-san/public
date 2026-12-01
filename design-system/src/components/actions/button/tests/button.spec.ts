import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/Button', () => {
	storyTestsFor('/button.stories.tsx');
});
