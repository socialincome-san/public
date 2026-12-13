import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Input', () => {
	storyTestsFor('/input.stories.tsx');
});
