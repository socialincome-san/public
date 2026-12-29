import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Overlays/Tabbed Dialog', () => {
	storyTestsFor('/tabbed-dialog.stories.tsx');

	test('only the body scrolls, not the dialog around it', async ({ page }) => {
		// Too low for the form, so it has to scroll
		await page.setViewportSize({ width: 1280, height: 500 });
		await openStory(page, 'overlays-tabbed-dialog--many-tabs-with-form');
		await page.getByRole('button', { name: 'Open record' }).click();
		const overflow = await page.getByRole('dialog').evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight);
		expect(overflow).toBe(0);
		await page.getByRole('button', { name: 'Save' }).scrollIntoViewIfNeeded();
		await expectStoryScreenshot(page, 'overlays-tabbed-dialog--many-tabs-with-form-scrolled.png');
	});

	test('the height follows the active tab', async ({ page }) => {
		await openStory(page, 'overlays-tabbed-dialog--default');
		await page.getByRole('button', { name: 'Open record' }).click();
		const height = () => page.getByRole('dialog').evaluate((dialog) => dialog.clientHeight);
		const shortTab = await height();
		await page.getByRole('tab', { name: 'Payments' }).click();
		await expect.poll(height).toBeGreaterThan(shortTab);
	});

	test('tabs keep room for their labels on a small screen', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openStory(page, 'overlays-tabbed-dialog--many-tabs-with-form');
		await page.getByRole('button', { name: 'Open record' }).click();
		const tabs = page.getByRole('tab');
		await expect(tabs).toHaveCount(6);
		const cutLabels = await tabs.evaluateAll((all) => all.filter((tab) => tab.scrollWidth > tab.clientWidth).length);
		expect(cutLabels).toBe(0);
		await page.getByRole('tab', { name: 'Audit log' }).click();
		await expect(page.getByText('Audit log 1', { exact: true })).toBeVisible();
	});

	test('an arrow leads to the tabs that do not fit, on a small screen only', async ({ page }) => {
		await openStory(page, 'overlays-tabbed-dialog--many-tabs-with-form');
		await page.getByRole('button', { name: 'Open record' }).click();
		const before = page.getByTestId('tabs-scroll-before');
		const after = page.getByTestId('tabs-scroll-after');
		await expect(page.getByRole('tab')).toHaveCount(6);
		await expect(after).toBeHidden();

		await page.setViewportSize({ width: 390, height: 844 });
		await expect(after).toBeVisible();
		await expect(before).toBeHidden();
		await expectNoA11yViolations(page);
		await after.click();
		await expect(before).toBeVisible();
		await expectStoryScreenshot(page, 'overlays-tabbed-dialog--many-tabs-with-form-small-screen.png');
		await page.getByRole('tab', { name: 'Audit log' }).click();
		await expect(after).toBeHidden();
	});

	test('the selected tab stays in view when the screen gets narrower', async ({ page }) => {
		await openStory(page, 'overlays-tabbed-dialog--many-tabs-with-form');
		await page.getByRole('button', { name: 'Open record' }).click();
		const lastTab = page.getByRole('tab', { name: 'Audit log' });
		await lastTab.click();
		await page.setViewportSize({ width: 390, height: 844 });
		await expect(page.getByTestId('tabs-scroll-before')).toBeVisible();
		await expect(lastTab).toBeInViewport({ ratio: 1 });
	});

	test('the scroll shadow goes away on a tab that does not scroll', async ({ page }) => {
		await openStory(page, 'overlays-tabbed-dialog--open-on-second-tab');
		await page.getByRole('button', { name: 'Open record' }).click();
		const shadow = page.getByRole('dialog').locator('[data-scrolled="true"]');
		await page.getByText('Payment 30', { exact: true }).scrollIntoViewIfNeeded();
		await expect(shadow).toHaveCount(1);
		await page.getByRole('tab', { name: 'Details' }).click();
		await expect(shadow).toHaveCount(0);
	});

	test('the drawer still follows the active tab after the keyboard was open', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openStory(page, 'overlays-tabbed-dialog--default');
		await page.getByRole('button', { name: 'Open record' }).click();
		const drawer = page.getByRole('dialog');
		await page.getByRole('textbox', { name: 'Name' }).focus();
		// The browser of the tests has no on-screen keyboard, which only shrinks the visual viewport
		const setVisibleHeight = (height: number) =>
			page.evaluate(async (value) => {
				Object.defineProperty(window.visualViewport, 'height', { configurable: true, value });
				window.visualViewport?.dispatchEvent(new Event('resize'));
				await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			}, height);
		const height = () => drawer.evaluate((element) => element.clientHeight);
		const shortTab = await height();
		await setVisibleHeight(500);
		await setVisibleHeight(844);
		await page.getByRole('tab', { name: 'Payments' }).click();
		await expect.poll(height).toBeGreaterThan(shortTab * 2);
	});
});
