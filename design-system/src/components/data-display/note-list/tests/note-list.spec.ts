import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	loadStories,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/Note List', () => {
	storyTestsFor('/note-list.stories.tsx');

	test('Default: clicking a date shows the exact date and time', async ({ page }) => {
		const story = loadStories('/note-list.stories.tsx').find(({ name }) => name === 'Default');
		if (!story) {
			throw new Error('Default story not found');
		}
		await openStory(page, story.id);
		const root = page.locator('#storybook-root');
		await root.getByRole('button', { name: '6 hours ago' }).click();
		await expect(root.getByRole('button', { name: '14.12.2026, 08:00' })).toHaveAttribute('aria-pressed', 'true');
		await expectNoA11yViolations(page);
	});

	test('Default: clicking a collapsed card opens its text and replies', async ({ page }) => {
		const story = loadStories('/note-list.stories.tsx').find(({ name }) => name === 'Default');
		if (!story) {
			throw new Error('Default story not found');
		}
		await openStory(page, story.id);
		const root = page.locator('#storybook-root');
		const toggle = root.getByRole('button', { name: /Flagged for review/ });
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(root.getByText('Phone was off, will try again tomorrow.')).toBeHidden();
		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(root.getByText('Phone was off, will try again tomorrow.')).toBeVisible();
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, `${story.id}-expanded.png`);
	});
});
