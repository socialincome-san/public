import { test } from '@playwright/test';
import { expectStoryScreenshot, openStory, storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/AnnouncementBar', () => {
	storyTestsFor('/announcement-bar.stories.tsx');

	// The stacked layout, the message for phones and the hidden button only exist below `sm`
	for (const id of ['feedback-announcementbar--mobile', 'feedback-announcementbar--mobile-message']) {
		test(`${id} (phone)`, async ({ page }) => {
			await page.setViewportSize({ width: 390, height: 844 });
			await openStory(page, id);
			await expectStoryScreenshot(page, `${id}-phone.png`);
		});
	}
});
