import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/Table', () => {
	storyTestsFor('/table.stories.tsx');

	test('Wide (keyboard scroll)', async ({ page }) => {
		await openStory(page, 'data-display-table--wide');
		const region = page.getByRole('region', { name: 'Payouts by month' });
		await page.keyboard.press('Tab');
		await expect(region).toBeFocused();
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-table--wide-focused.png');
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
	});
});
