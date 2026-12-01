import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Switch', () => {
	storyTestsFor('/switch.stories.tsx');
});
