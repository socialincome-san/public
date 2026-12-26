import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteMenuDesktop', () => {
	storyTestsFor('/site-menu-desktop.stories.tsx');
});
