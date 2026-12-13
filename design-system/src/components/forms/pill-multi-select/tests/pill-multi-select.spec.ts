import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Pill Multi Select', () => {
	storyTestsFor('/pill-multi-select.stories.tsx');
});
