import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteAccountMenu', () => {
	storyTestsFor('/site-account-menu.stories.tsx');
});
