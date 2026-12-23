import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteMenuMobile', () => {
	storyTestsFor('/site-menu-mobile.stories.tsx');

	// The story starts closed, and its button only shows below the full menu
	test('Default (open)', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openStory(page, 'navigation-sitemenumobile--default');
		await page.getByRole('button', { name: 'Open menu' }).click();
		await expect(page.getByRole('dialog')).toBeVisible();
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'navigation-sitemenumobile--default-open.png');
	});
});
