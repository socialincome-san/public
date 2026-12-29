import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/EventCard', () => {
	storyTestsFor('/event-card.stories.tsx');

	test('opens the details, closes them with Escape and returns the focus to the card', async ({ page }) => {
		await openStory(page, 'data-display-eventcard--small');
		const card = page.getByRole('button', { name: /Writathon/ });
		await card.click();
		const dialog = page.getByRole('dialog', { name: 'Writathon' });
		await expect(dialog).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(card).toBeFocused();
	});

	test('shows all people and all photos on request', async ({ page }) => {
		await openStory(page, 'data-display-eventcard--details-past');
		const dialog = page.getByRole('dialog', { name: 'Writathon' });
		await expect(dialog.getByText('Jrene Rolli')).toBeHidden();
		await dialog.getByRole('button', { name: 'Show all 11 people' }).click();
		await expect(dialog.getByText('Jrene Rolli')).toBeVisible();
		await expect(dialog.getByRole('button', { name: 'Show fewer people' })).toHaveAttribute('aria-expanded', 'true');

		await openStory(page, 'data-display-eventcard--details-many-photos');
		const photos = page.getByRole('dialog', { name: 'Volunteer Retreat' }).getByRole('button', { name: /^Open photo/ });
		await expect(photos).toHaveCount(10);
		await page.getByRole('button', { name: 'Show all 24 photos' }).click();
		await expect(photos).toHaveCount(24);
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-eventcard--details-many-photos-expanded.png');
	});

	test('Escape in the photo viewer closes only the viewer', async ({ page }) => {
		await openStory(page, 'data-display-eventcard--details-past');
		const details = page.getByRole('dialog', { name: 'Writathon' }).first();
		const photo = details.getByRole('button', { name: /^Open photo 3 of 10/ });
		await photo.click();
		const next = page.getByRole('button', { name: 'Next photo' });
		await expect(next).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(next).toBeHidden();
		await expect(details).toBeVisible();
		await expect(photo).toBeFocused();
	});

	test('puts the open event in the address, and that address opens its details', async ({ page }) => {
		await openStory(page, 'data-display-eventcard--small');
		const dialog = page.getByRole('dialog', { name: 'Writathon' });
		await page.getByRole('button', { name: /Writathon/ }).click();
		await expect(dialog).toBeVisible();
		expect(new URL(page.url()).searchParams.get('event')).toBe('writathon');

		await page.reload();
		await expect(dialog).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		expect(new URL(page.url()).searchParams.has('event')).toBe(false);
	});

	test('copies the address of the event', async ({ page, context }) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await openStory(page, 'data-display-eventcard--details-past');
		const dialog = page.getByRole('dialog', { name: 'Writathon' });
		await dialog.getByRole('button', { name: 'Copy event link' }).click();
		await expect(dialog.getByRole('button', { name: 'Link copied' })).toBeVisible();
		const copied = await page.evaluate(() => navigator.clipboard.readText());
		expect(new URL(copied).searchParams.get('event')).toBe('writathon');
	});

	test('sign-up and calendar file show for upcoming events only', async ({ page }) => {
		await openStory(page, 'data-display-eventcard--details-upcoming');
		const dialog = page.getByRole('dialog', { name: 'Social Income Lake Night' });
		await expect(dialog.getByRole('link', { name: 'Sign up' })).toBeVisible();
		await expect(dialog.getByRole('link', { name: 'Add to calendar' })).toBeVisible();
		await expect(dialog.getByRole('link', { name: 'And you?' })).toBeVisible();

		await openStory(page, 'data-display-eventcard--details-past');
		const past = page.getByRole('dialog', { name: 'Writathon' });
		await expect(past.getByRole('link', { name: 'Agenda (PDF)' })).toBeVisible();
		await expect(past.getByRole('link', { name: 'Sign up' })).toHaveCount(0);
		await expect(past.getByRole('link', { name: 'Add to calendar' })).toHaveCount(0);
	});
});
