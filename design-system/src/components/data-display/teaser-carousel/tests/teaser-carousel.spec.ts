import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/Teaser Carousel', () => {
	storyTestsFor('/teaser-carousel.stories.tsx');

	test('arrows, bars and arrow keys switch the story', async ({ page }) => {
		const storyId = 'data-display-teaser-carousel--default';
		await openStory(page, storyId);
		const title = page.getByRole('heading', { level: 3 });
		const link = page.getByRole('link', { name: 'Read this story' });

		await page.getByRole('button', { name: 'Next story' }).click();
		await expect(title).toHaveText('What changes when an income arrives every month');
		await expect(link).toHaveAttribute('href', '#story-2');

		await page.getByRole('button', { name: 'Show story 3' }).click();
		await expect(title).toHaveText('Why people give one percent');
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, `${storyId}-last.png`);

		await page.keyboard.press('ArrowRight');
		await expect(title).toHaveText('A morning at the market');

		await page.getByRole('button', { name: 'Previous story' }).click();
		await expect(title).toHaveText('Why people give one percent');
	});
});
