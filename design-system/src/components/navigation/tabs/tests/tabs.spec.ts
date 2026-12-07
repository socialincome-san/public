import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/Tabs', () => {
	storyTestsFor('/tabs.stories.tsx');
});
