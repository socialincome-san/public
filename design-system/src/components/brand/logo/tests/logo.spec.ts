import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Brand/Logo', () => {
	storyTestsFor('/logo.stories.tsx');
});
