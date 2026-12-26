import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/FilterBar', () => {
	storyTestsFor('/filter-bar.stories.tsx');
});
