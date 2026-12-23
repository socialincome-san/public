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

	test('closes the open menu when the window grows to the full menu', async ({ page }) => {
		// Not by role: hidden by CSS, a dialog that is still mounted has none
		const dialog = page.locator('[role="dialog"]');

		await page.setViewportSize({ width: 1000, height: 720 });
		await openStory(page, 'navigation-siteheader--logged-out');
		await page.getByRole('button', { name: 'Open menu' }).click();
		await expect(dialog).toBeVisible();

		await page.setViewportSize({ width: 1100, height: 720 });
		await expect(dialog).toHaveCount(0);
		await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none');
		// The menu button is hidden here, so the focus cannot return to it
		await expect(page.getByRole('link', { name: 'Social Income home' })).toBeFocused();

		await page.setViewportSize({ width: 1000, height: 720 });
		await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
		await expect(dialog).toHaveCount(0);
	});
});
