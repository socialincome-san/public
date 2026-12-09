import { expect, test, type Page } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

const DEFAULT = 'data-display-photo-gallery--default';
const THREE_PHOTOS = 'data-display-photo-gallery--three-photos';
const EIGHTEEN_PHOTOS = 'data-display-photo-gallery--eighteen-photos';

const gallery = (page: Page) => page.locator('#storybook-root figure');
const photo = (page: Page, number: number) => gallery(page).getByRole('button', { name: `Open photo ${number} of` });
const badge = (page: Page, number: number) => photo(page, number).locator('span[aria-hidden]');
const content = (page: Page, number: number) => photo(page, number).locator('> span');
const dimOf = (page: Page, number: number) =>
	content(page, number).evaluate((element) => getComputedStyle(element, '::after').opacity);
const dialog = (page: Page) => page.getByRole('dialog');
// As a person does it: the pointer first rests on the pile, which scatters, and then clicks the photo where it
// landed. A click in the same instant can miss the photo, which moves away between the press and the release
const openWithMouse = async (page: Page, number: number) => {
	await photo(page, 1).hover();
	await expect(gallery(page)).toHaveAttribute('data-stage', 'scatter');
	await photo(page, number).click();
};
const bar = (page: Page, number: number) => dialog(page).getByRole('button', { name: `Open photo ${number} of` });
const expectCurrent = (page: Page, number: number) => expect(bar(page, number)).toHaveAttribute('aria-current', 'true');
const transformOf = (page: Page, number: number) =>
	photo(page, number).evaluate((element) => getComputedStyle(element).transform);

test.describe('Data Display/Photo Gallery', () => {
	storyTestsFor('/photo-gallery.stories.tsx');

	test.describe('with a mouse', () => {
		test('scatters on hover, marks the hovered photo and collapses when the pointer leaves', async ({ page }) => {
			await openStory(page, DEFAULT);
			const pile = await transformOf(page, 5);
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');

			await photo(page, 1).hover();
			await expect(gallery(page)).toHaveAttribute('data-stage', 'scatter');
			expect(await transformOf(page, 5)).not.toBe(pile);
			// The photo may have moved away from under the pointer
			await photo(page, 1).hover();
			await expect(badge(page, 1)).toHaveCSS('opacity', '1');
			await expect(badge(page, 2)).toHaveCSS('opacity', '0');
			// The hovered photo comes out of the pile a little and keeps its tone, the others get darker
			await expect(content(page, 1)).not.toHaveCSS('translate', 'none');
			await expect(content(page, 1)).toHaveCSS('scale', '1.03');
			await expect(content(page, 2)).toHaveCSS('translate', 'none');
			await expect(content(page, 2)).toHaveCSS('scale', 'none');
			expect(await dimOf(page, 1)).toBe('0');
			expect(await dimOf(page, 2)).toBe('0.05');

			await page.mouse.move(0, 0);
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');
			expect(await transformOf(page, 5)).toBe(pile);
		});

		test('scatters differently every time', async ({ page }) => {
			await openStory(page, EIGHTEEN_PHOTOS);
			await photo(page, 1).hover();
			const first = await transformOf(page, 12);
			await page.mouse.move(0, 0);
			await photo(page, 1).hover();

			expect(await transformOf(page, 12)).not.toBe(first);
		});

		test('opens the clicked photo between its neighbors', async ({ page }) => {
			await openStory(page, DEFAULT);
			await openWithMouse(page, 1);

			await expect(dialog(page)).toBeVisible();
			await expectCurrent(page, 1);
			await expect(dialog(page).getByRole('button', { name: 'Previous photo' })).toBeDisabled();
			await expectNoA11yViolations(page);
			await expectStoryScreenshot(page, `${DEFAULT}-detail.png`);
		});

		test('moves through the photos with the keyboard and returns to the pile on Escape', async ({ page }) => {
			await openStory(page, DEFAULT);
			await photo(page, 1).focus();
			await page.keyboard.press('Enter');
			await expectCurrent(page, 1);

			await page.keyboard.press('ArrowRight');
			await page.keyboard.press('ArrowRight');
			await expectCurrent(page, 3);
			await page.keyboard.press('ArrowLeft');
			await expectCurrent(page, 2);

			await page.keyboard.press('Escape');
			await expect(dialog(page)).toBeHidden();
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');
			await expect(photo(page, 1)).toBeFocused();
		});

		test('makes another photo the current one on a click on it or on its bar', async ({ page }) => {
			await openStory(page, DEFAULT);
			await openWithMouse(page, 1);
			await dialog(page).getByRole('button', { name: 'Next photo' }).click();
			await expectCurrent(page, 2);

			// The viewport cuts the neighbor off, only its near edge can be clicked
			await dialog(page)
				.locator('button[tabindex="-1"]')
				.nth(2)
				.click({ position: { x: 20, y: 100 } });
			await expectCurrent(page, 3);

			await bar(page, 7).click();
			await expectCurrent(page, 7);
			await expect(dialog(page).getByRole('img').nth(6)).toBeInViewport({ ratio: 1 });
		});

		test('keeps the arrow keys after a button reached the last photo, and closes on a click beside the photos', async ({
			page,
		}) => {
			await openStory(page, 'data-display-photo-gallery--three-photos');
			await openWithMouse(page, 2);
			const next = dialog(page).getByRole('button', { name: 'Next photo' });
			await next.focus();
			await page.keyboard.press('Enter');
			await expectCurrent(page, 3);
			await expect(next).toBeDisabled();
			await expect(next).toBeFocused();

			await page.keyboard.press('ArrowLeft');
			await expectCurrent(page, 2);

			// Above the row of photos
			await page.mouse.click(300, 40);
			await expect(dialog(page)).toBeHidden();
		});

		test('shows panoramas and portraits whole, each as wide as it is', async ({ page }) => {
			await openStory(page, 'data-display-photo-gallery--panorama-and-portrait');
			await openWithMouse(page, 1);
			await dialog(page).getByRole('button', { name: 'Next photo' }).click();
			await expectCurrent(page, 2);

			// As wide for their height as the files are: nothing of them is cut off
			const ratios = () =>
				dialog(page)
					.getByRole('img')
					.evaluateAll((images) =>
						images.flatMap((image) => {
							const { width, height } = image.getBoundingClientRect();

							return image instanceof HTMLImageElement
								? [{ shown: width / height, file: image.naturalWidth / image.naturalHeight }]
								: [];
						}),
					);
			await expect.poll(async () => (await ratios()).every(({ file }) => file > 0)).toBe(true);
			const [panorama, portrait] = await ratios();
			expect(panorama.shown).toBeCloseTo(3, 2);
			expect(panorama.file).toBeCloseTo(3, 2);
			expect(portrait.shown).toBeCloseTo(0.75, 2);
			expect(portrait.file).toBeCloseTo(0.75, 2);
			await expectStoryScreenshot(page, 'data-display-photo-gallery--panorama-and-portrait-detail.png');
		});
	});

	test.describe('on a low screen', () => {
		test.use({ viewport: { width: 667, height: 230 } });

		test('still shows the photos, above the buttons', async ({ page }) => {
			await openStory(page, THREE_PHOTOS);
			await photo(page, 1).focus();
			await page.keyboard.press('Enter');

			const current = await dialog(page).locator('button[aria-current="true"]:has(img)').boundingBox();
			const next = await dialog(page).getByRole('button', { name: 'Next photo' }).boundingBox();
			expect(current?.height).toBeGreaterThan(80);
			expect(current?.y).toBeGreaterThanOrEqual(0);
			expect((current?.y ?? 0) + (current?.height ?? 0)).toBeLessThanOrEqual(next?.y ?? 0);
		});
	});

	test.describe('on a phone', () => {
		test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

		test('scatters on the first tap, marks every photo and collapses on a tap beside the photos', async ({ page }) => {
			await openStory(page, THREE_PHOTOS);
			await photo(page, 1).tap();

			await expect(gallery(page)).toHaveAttribute('data-stage', 'scatter');
			await expect(dialog(page)).toBeHidden();
			for (const number of [1, 2, 3]) {
				await expect(badge(page, number)).toHaveCSS('opacity', '1');
				expect(await dimOf(page, number)).toBe('0');
			}

			await expect(gallery(page).locator('figcaption')).toHaveCSS('opacity', '0');
			// A column of up to four photos leaves a strip free at the edges of the screen
			await page.touchscreen.tap(5, 400);
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');
		});

		test('returns to the pile when the phone is turned, not when only the height changes', async ({ page }) => {
			await openStory(page, THREE_PHOTOS);
			await photo(page, 1).tap();
			await expect(gallery(page)).toHaveAttribute('data-stage', 'scatter');

			// As when the browser hides its toolbar
			await page.setViewportSize({ width: 390, height: 780 });
			await page.waitForTimeout(100);
			await expect(gallery(page)).toHaveAttribute('data-stage', 'scatter');

			await page.setViewportSize({ width: 844, height: 390 });
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');
		});

		test('opens a sheet on the tapped photo, with every photo at full width', async ({ page }) => {
			await openStory(page, 'data-display-photo-gallery--panorama-and-portrait');
			await photo(page, 1).tap();
			await photo(page, 2).tap({ force: true });

			await expect(dialog(page).getByRole('heading', { name: 'Field visit, Kenema' })).toBeVisible();
			await expectCurrent(page, 2);
			const widths = await dialog(page)
				.getByRole('img')
				.evaluateAll((images) => images.map((image) => image.getBoundingClientRect().width));
			// The sheet leaves 24px on both sides and has a border
			expect(widths).toEqual([340, 340, 340]);
			await expect(dialog(page).getByRole('img').nth(1)).toBeInViewport({ ratio: 1 });
			await expectNoA11yViolations(page);
			await expectStoryScreenshot(page, 'data-display-photo-gallery--panorama-and-portrait-detail-phone.png');
		});

		test('follows the scroll position, jumps to the photo of a bar and closes', async ({ page }) => {
			await openStory(page, EIGHTEEN_PHOTOS);
			await photo(page, 1).tap();
			await photo(page, 1).tap();
			await expectCurrent(page, 1);

			const column = dialog(page).locator('[tabindex="0"]');
			await column.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
			await expectCurrent(page, 18);

			// Next to the start the scroll range is short: the photo that was asked for stays the current one
			await bar(page, 2).tap();
			await expectCurrent(page, 2);
			await column.evaluate((element) => element.scrollBy({ top: 6 }));
			await page.waitForTimeout(100);
			await expectCurrent(page, 2);

			await bar(page, 12).tap();
			await expectCurrent(page, 12);
			await expect(dialog(page).getByRole('img').nth(11)).toBeInViewport({ ratio: 1 });

			await dialog(page).getByRole('button', { name: 'Close' }).tap();
			await expect(dialog(page)).toBeHidden();
			await expect(gallery(page)).toHaveAttribute('data-stage', 'pile');
		});
	});
});
