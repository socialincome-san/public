import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Textarea', () => {
	storyTestsFor('/textarea.stories.tsx');
});
