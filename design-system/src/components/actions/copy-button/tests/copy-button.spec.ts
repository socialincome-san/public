import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/CopyButton', () => {
	storyTestsFor('/copy-button.stories.tsx');
});
