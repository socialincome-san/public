import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/MultiSelect', () => {
	storyTestsFor('/multi-select.stories.tsx');
});
