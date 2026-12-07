import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Calendar', () => {
	storyTestsFor('/calendar.stories.tsx');
});
