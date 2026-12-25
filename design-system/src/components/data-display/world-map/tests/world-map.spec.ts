import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/WorldMap', () => {
	storyTestsFor('/world-map.stories.tsx');

	test('hovering a pill opens its card', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--universities');
		const pill = page.getByRole('link', { name: 'Harvard University, Cambridge, United States' });
		await pill.hover();
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup).toBeVisible();
		await expect(popup).toContainText('Harvard University');
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-worldmap--universities-popup.png');
	});

	test('a cluster opens a list of its entries', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--volunteers-by-country');
		const cluster = page.getByRole('button', { name: '2 people' });
		await cluster.click();
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup).toBeVisible();
		await expect(popup.getByRole('link')).toHaveCount(2);
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-worldmap--volunteers-by-country-cluster.png');
	});

	test('escape closes the popup a keyboard opened', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--volunteers-by-country');
		const cluster = page.getByRole('button', { name: '2 people' });
		await cluster.focus();
		await expect(page.locator('[data-popup][data-open="true"]')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
		// Enter moves the focus into the list; Escape must hand it back without reopening the popup
		await page.keyboard.press('Enter');
		await expect(page.locator('[data-popup][data-open="true"]').getByRole('link').first()).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(cluster).toBeFocused();
		await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
	});

	test('a cluster opened with the keyboard keeps its popup while the focus is inside', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--volunteers-by-country');
		const cluster = page.getByRole('button', { name: '2 people' });
		await cluster.focus();
		await page.keyboard.press('Enter');
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup.getByRole('link').first()).toBeFocused();
		// The popup must survive the delayed hide that the button's blur used to schedule
		await page.waitForTimeout(400);
		await expect(popup).toBeVisible();
		// Tabbing past the last entry closes it
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
	});

	test('escape stays on the focused marker after an earlier cluster was left', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--volunteers-by-country');
		const cluster = page.getByRole('button', { name: '2 people' });
		await cluster.focus();
		await page.keyboard.press('Enter');
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup.getByRole('link').first()).toBeFocused();
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(popup).toHaveCount(0);
		const other = page.locator('a[data-group]:visible').first();
		await other.focus();
		await page.keyboard.press('Escape');
		await expect(other).toBeFocused();
	});

	test('escape hands the focus back after a click opened the popup', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--volunteers-by-country');
		const cluster = page.getByRole('button', { name: '2 people' });
		await cluster.click();
		const popup = page.locator('[data-popup][data-open="true"]');
		await popup.getByRole('link').first().focus();
		await page.keyboard.press('Escape');
		await expect(popup).toHaveCount(0);
		await expect(cluster).toBeFocused();
	});

	test('escape hands the focus back to a marker whose pill found no place', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--crowded');
		const marker = page.locator('li:has([aria-hidden="true"].bg-card) button[aria-expanded]').first();
		await marker.focus();
		await page.keyboard.press('Enter');
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup.getByRole('link').first()).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(popup).toHaveCount(0);
		await expect(marker).toBeFocused();
	});

	test('escape inside a country card hands the focus to the map', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--country-cards');
		// On the country, away from its marker: the card has no trigger to return the focus to
		const box = await page.locator('path[data-country="br"]').boundingBox();
		if (!box) {
			throw new Error('Brazil is not on the map');
		}
		await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
		const popup = page.locator('[data-popup][data-open="true"]');
		await popup.getByRole('link').first().focus();
		await page.keyboard.press('Escape');
		await expect(popup).toHaveCount(0);
		await expect(page.locator('[role="group"]:has([data-popup])')).toBeFocused();
	});

	test.describe('on a touch screen', () => {
		test.use({ hasTouch: true });

		test('a second tap on an open cluster closes it', async ({ page }) => {
			await openStory(page, 'data-display-worldmap--crowded');
			// Spain's pill sits displaced from its marker, so the open popup leaves it tappable
			const cluster = page.locator('button[data-group="country-es"]');
			await cluster.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toBeVisible();
			await cluster.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
		});

		test('an open entry without a link leaves its own pill tappable', async ({ page }) => {
			await openStory(page, 'data-display-worldmap--universities');
			const pill = page.getByRole('button', { name: /Oxford/ });
			await pill.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toBeVisible();
			await pill.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
		});

		test('an open cluster leaves its own pill tappable', async ({ page }) => {
			await openStory(page, 'data-display-worldmap--volunteers-by-country');
			const cluster = page.getByRole('button', { name: '2 people' });
			await cluster.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toBeVisible();
			await cluster.tap();
			await expect(page.locator('[data-popup][data-open="true"]')).toHaveCount(0);
		});
	});

	test('an open popup closes for good once zooming moves its marker out of view', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--with-navigation');
		const popup = page.locator('[data-popup][data-open="true"]');
		// The groups run west to east, so the last one leaves the view first
		await page.locator('[data-group]:visible').last().click();
		await expect(popup).toBeVisible();
		// Scripted clicks keep the pointer still: crossing the map would close the popup by itself
		await page.getByRole('button', { name: 'Zoom in' }).dispatchEvent('click');
		await page.getByRole('button', { name: 'Zoom in' }).dispatchEvent('click');
		await expect(popup).toHaveCount(0);
		await page.getByRole('button', { name: 'Reset the view' }).dispatchEvent('click');
		await expect(page.getByRole('button', { name: 'Reset the view' })).toHaveCount(0);
		await expect(popup).toHaveCount(0);
	});

	test('an open popup moves back into the viewport when the window narrows', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--markers');
		// The markers run west to east, so the last one sits closest to the right edge
		await page.locator('[data-group]').last().focus();
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup).toBeVisible();
		await page.setViewportSize({ width: 480, height: 800 });
		await expect
			.poll(() => popup.evaluate((node) => node.getBoundingClientRect().right <= document.documentElement.clientWidth))
			.toBe(true);
	});

	test('a popup at the edge of a small screen stays inside the viewport', async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 640 });
		await openStory(page, 'data-display-worldmap--edges');
		const popup = page.locator('[data-popup][data-open="true"]');
		const markers = page.locator('[data-group]');
		await expect(markers).toHaveCount(2);
		for (const marker of await markers.all()) {
			await marker.focus();
			await expect(popup).toBeVisible();
			await expect
				.poll(() =>
					popup.evaluate((node) => {
						const { left, right } = node.getBoundingClientRect();

						return left >= 0 && right <= document.documentElement.clientWidth;
					}),
				)
				.toBe(true);
		}
	});

	test('the keyboard can scroll a cluster without links', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--without-links');
		const cluster = page.getByRole('button', { name: '12 people' });
		await cluster.focus();
		await page.keyboard.press('Enter');
		const list = page.locator('[data-popup][data-open="true"]').getByRole('list');
		await expect(list).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
		await page.keyboard.press('Escape');
		await expect(cluster).toBeFocused();
	});

	test('the arrow keys pan the zoomed map', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--with-navigation');
		const map = page.getByRole('group', { name: 'World map of universities and volunteers' });
		const viewBox = () => map.locator('svg:has(linearGradient)').first().getAttribute('viewBox');
		const zoomIn = page.getByRole('button', { name: 'Zoom in' });
		await zoomIn.focus();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('button', { name: 'Reset the view' })).toBeVisible();
		const before = await viewBox();
		await page.keyboard.press('ArrowLeft');
		await expect.poll(viewBox).not.toBe(before);
		await page.keyboard.press('ArrowRight');
		await expect.poll(viewBox).toBe(before);
		// Panning a focused marker out of view must not strand the keyboard
		await map.locator('[data-group]:visible').first().focus();
		for (let press = 0; press < 5; press++) {
			await page.keyboard.press('ArrowRight');
		}
		await expect.poll(() => map.evaluate((node) => node.contains(document.activeElement))).toBe(true);
	});

	test('the zoom controls crop the view', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--with-navigation');
		await page.getByRole('button', { name: 'Zoom in' }).click();
		await expect(page.getByRole('button', { name: 'Reset the view' })).toBeVisible();
		await expectStoryScreenshot(page, 'data-display-worldmap--with-navigation-zoomed.png');
		await page.getByRole('button', { name: 'Reset the view' }).click();
		await expect(page.getByRole('button', { name: 'Reset the view' })).toHaveCount(0);
	});

	test('a double click zooms in on the clicked spot', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--with-navigation');
		const map = page.getByRole('group', { name: 'World map of universities and volunteers' });
		const box = await map.boundingBox();
		if (!box) {
			throw new Error('The map is not on the page');
		}
		// Open water in the south Atlantic, clear of every pill
		await page.mouse.dblclick(box.x + box.width * 0.35, box.y + box.height * 0.8);
		await expect(page.getByRole('button', { name: 'Reset the view' })).toBeVisible();
		await page.getByRole('button', { name: 'Reset the view' }).click();
		await expect(page.getByRole('button', { name: 'Reset the view' })).toHaveCount(0);
	});

	test('with country cards, hovering a country opens the card of everyone in it', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--country-cards');
		// North-western Brazil: on the country, away from its marker at the visual centre
		const brazil = page.locator('path[data-country="br"]');
		const box = await brazil.boundingBox();
		if (!box) {
			throw new Error('Brazil is not on the map');
		}
		await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup).toBeVisible();
		await expect(popup).toContainText('João');
	});

	test('with country cards, a cluster names its country', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--country-cards');
		await page.getByRole('button', { name: '2 people' }).click();
		const popup = page.locator('[data-popup][data-open="true"]');
		await expect(popup).toBeVisible();
		await expect(popup).toContainText('Switzerland');
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-worldmap--country-cards-cluster.png');
	});

	test('the visitor filter narrows the map to one kind of entry', async ({ page }) => {
		await openStory(page, 'data-display-worldmap--visitor-filter');
		await expect(page.getByRole('link', { name: 'Emma, United States' })).toBeVisible();
		await page.getByRole('button', { name: 'Universities', exact: true }).click();
		await expect(page.getByRole('link', { name: 'Emma, United States' })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Harvard University, Cambridge, United States' })).toBeVisible();
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-worldmap--visitor-filter-universities.png');
		await page.getByRole('button', { name: 'All' }).click();
		await expect(page.getByRole('link', { name: 'Emma, United States' })).toBeVisible();
	});
});
