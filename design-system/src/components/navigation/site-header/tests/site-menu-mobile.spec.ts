import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteMenuMobile', () => {
	storyTestsFor('/site-menu-mobile.stories.tsx');
});
