import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Check List', () => {
	storyTestsFor('/check-list.stories.tsx');
});
