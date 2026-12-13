import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/FilterTrigger', () => {
	storyTestsFor('/filter-trigger.stories.tsx');
});
