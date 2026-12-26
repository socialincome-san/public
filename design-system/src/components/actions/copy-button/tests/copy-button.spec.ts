import { expect, test } from '@playwright/test';
import { openStory, storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/CopyButton', () => {
	storyTestsFor('/copy-button.stories.tsx');

	test('says so when the browser refuses to copy', async ({ page }) => {
		await openStory(page, 'actions-copybutton--default');
		await page.evaluate(() => {
			navigator.clipboard.writeText = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
		});
		await page.getByRole('button', { name: 'Copy ID to clipboard' }).click();
		await expect(page.getByRole('button', { name: 'Could not copy ID' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Copy ID to clipboard' })).toBeVisible();
	});

	test('shows the result of a retry for the full time', async ({ page }) => {
		await page.clock.install({ time: new Date('2029-12-31T23:00:00Z') });
		await openStory(page, 'actions-copybutton--default');
		await page.evaluate(() => {
			let attempts = 0;
			navigator.clipboard.writeText = () =>
				attempts++ === 0 ? Promise.reject(new DOMException('Denied', 'NotAllowedError')) : Promise.resolve();
		});
		await page.clock.pauseAt(new Date('2030-01-01T00:00:00Z'));
		const button = page.getByRole('button');
		await button.click();
		await expect(button).toHaveAccessibleName('Could not copy ID');
		await page.clock.runFor(1000);
		await button.click();
		await page.clock.runFor(1000);
		await expect(button).toHaveAccessibleName('ID copied');
	});
});
