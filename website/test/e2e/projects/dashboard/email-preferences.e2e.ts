import { expect, test } from '../../test';

// The tests reach no SendGrid, so the page shows either the preferences or its load error.
test('dashboard email preferences: the tab opens the page', async ({ page }) => {
	await page.goto('/en/usd/dashboard/profile');
	await page.getByRole('link', { name: 'Email preferences' }).click();

	await expect(page).toHaveURL(/\/en\/usd\/dashboard\/email-preferences$/);
	await expect(page.getByText(/Choose which emails you receive|We could not load your email preferences/)).toBeVisible();
});
