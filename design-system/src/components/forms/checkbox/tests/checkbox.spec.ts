import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Checkbox', () => {
	storyTestsFor('/checkbox.stories.tsx');
});
