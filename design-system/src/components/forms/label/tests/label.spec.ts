import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Label', () => {
	storyTestsFor('/label.stories.tsx');
});
