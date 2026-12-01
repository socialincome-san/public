import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	loadStories,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Overlays/Dialog', () => {
	storyTestsFor('/dialog.stories.tsx');

	// The stories start closed, with the button that opens the dialog
	for (const story of loadStories('/dialog.stories.tsx')) {
		test(`${story.name} (open)`, async ({ page }) => {
			await openStory(page, story.id);
			await page.locator('#storybook-root').getByRole('button').first().click();
			await expect(page.getByRole('dialog')).toBeVisible();
			await expectNoA11yViolations(page);
			await expectStoryScreenshot(page, `${story.id}-open.png`);
		});
	}
});
