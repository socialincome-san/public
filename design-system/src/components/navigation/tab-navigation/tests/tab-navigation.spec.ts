import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/TabNavigation', () => {
	storyTestsFor('/tab-navigation.stories.tsx');
});
