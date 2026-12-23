import { expectNoA11yViolations } from '../../a11y';
import { expect, test } from '../../test';

// The servers have no SendGrid list (playwright.config.ts), so the newsletter status is unavailable.
test('dashboard email preferences: the tab opens the page', async ({ page }) => {
	await page.goto('/en/usd/dashboard/profile');
	await page.getByRole('link', { name: 'Email preferences' }).click();

	await expect(page).toHaveURL(/\/en\/usd\/dashboard\/email-preferences$/);
	await expect(page.getByText('Status currently unavailable')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Unsubscribe from all optional emails' })).toBeVisible();
	await expectNoA11yViolations(page);
});
