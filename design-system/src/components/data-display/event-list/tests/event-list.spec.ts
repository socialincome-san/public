import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/EventList', () => {
	storyTestsFor('/event-list.stories.tsx');

	test('changes from the cards to the list and back', async ({ page }) => {
		await openStory(page, 'data-display-eventlist--with-view-switch');
		const list = page.getByRole('radio', { name: 'List' });
		await list.click();
		await expect(list).toBeChecked();
		await expect(page.getByRole('button', { name: /Writathon/ })).toBeVisible();
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-eventlist--with-view-switch-list.png');
		await page.getByRole('radio', { name: 'Cards' }).click();
		await expect(page.getByRole('radio', { name: 'Cards' })).toBeChecked();
	});
});
