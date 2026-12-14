import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Organization Card', () => {
	storyTestsFor('/organization-card.stories.tsx');
});
