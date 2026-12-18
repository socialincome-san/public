import { expect, test } from '@playwright/test';
import { openStory, storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteHeader', () => {
	storyTestsFor('/site-header.stories.tsx');

	for (const { story, loginIconFrom } of [
		{ story: 'navigation-siteheader--short-labels', loginIconFrom: 1024 },
		{ story: 'navigation-siteheader--logged-out', loginIconFrom: 1168 },
	]) {
		test(`${story} shows the full menu from 1024px and the login icon from ${loginIconFrom}px`, async ({ page }) => {
			const menuButton = page.getByRole('button', { name: 'Open menu' });
			const fullMenu = page.locator('[data-desktop-menu]');
			const login = page.getByRole('link', { name: 'Log in' });
			const loginIcon = login.locator('svg');

			await page.setViewportSize({ width: 1023, height: 720 });
			await openStory(page, story);
			await expect(menuButton).toBeVisible();
			await expect(fullMenu).toBeHidden();
			await expect(login).toBeHidden();

			await page.setViewportSize({ width: 1024, height: 720 });
			await expect(menuButton).toBeHidden();
			await expect(fullMenu).toBeVisible();
			await expect(login).toBeVisible();

			// Left out, the icon is clipped to a pixel
			await page.setViewportSize({ width: Math.max(loginIconFrom - 1, 1024), height: 720 });
			expect((await loginIcon.boundingBox())?.width).toBe(loginIconFrom > 1024 ? 1 : 16);
			await page.setViewportSize({ width: loginIconFrom, height: 720 });
			expect((await loginIcon.boundingBox())?.width).toBe(16);
		});
	}
});
