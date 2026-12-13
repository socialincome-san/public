import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/RowLink', () => {
	storyTestsFor('/row-link.stories.tsx');
});
