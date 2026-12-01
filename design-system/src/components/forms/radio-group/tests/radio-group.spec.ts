import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/RadioGroup', () => {
	storyTestsFor('/radio-group.stories.tsx');
});
