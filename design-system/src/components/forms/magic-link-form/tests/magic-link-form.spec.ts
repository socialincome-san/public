import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/MagicLinkForm', () => {
	storyTestsFor('/magic-link-form.stories.tsx');
});
