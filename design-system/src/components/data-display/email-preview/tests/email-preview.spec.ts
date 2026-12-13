import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Email Preview', () => {
	storyTestsFor('/email-preview.stories.tsx');
});
