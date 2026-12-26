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
});
