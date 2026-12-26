import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/Add Menu', () => {
	storyTestsFor('/add-menu.stories.tsx');
});
