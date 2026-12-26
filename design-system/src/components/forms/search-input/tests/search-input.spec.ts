import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/SearchInput', () => {
	storyTestsFor('/search-input.stories.tsx');
});
