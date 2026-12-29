import { test } from '@playwright/test';
import { expectStoryScreenshot, openStory, storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/ComparisonTable', () => {
	storyTestsFor('/comparison-table.stories.tsx');

	for (const story of ['default', 'nothing-compared', 'full']) {
		test(`${story} on a small screen`, async ({ page }) => {
			const id = `data-display-comparisontable--${story}`;
			await page.setViewportSize({ width: 390, height: 844 });
			await openStory(page, id);
			await expectStoryScreenshot(page, `${id}-small-screen.png`);
		});
	}
});
