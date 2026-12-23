import { type Page } from '@playwright/test';
import { expectNoA11yViolations } from '../../a11y';
import { expect, test } from '../../test';

test.use({ seed: false });

// The layout fixture (fixtures/storyblok/globals-layout.ts) has an announcement for EUR pages only.
const ANNOUNCEMENT_TEXT = 'Deterministic announcement for Playwright';

const announcement = (page: Page) => page.getByRole('region', { name: 'Announcement' });

const closeAnnouncement = (page: Page) => announcement(page).getByRole('button', { name: 'Close announcement' }).click();

const readHead = (page: Page) =>
	page.evaluate(() => ({
		title: document.title,
		description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
		openGraphTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content'),
		openGraphDescription: document.querySelector('meta[property="og:description"]')?.getAttribute('content'),
	}));

test('website announcement: is shown above the header on pages of its currency', async ({ page }) => {
	await page.goto('/en/eur');

	await expect(announcement(page)).toBeVisible();
	await expect(announcement(page)).toContainText(ANNOUNCEMENT_TEXT);
	await expect(announcement(page).getByRole('link', { name: 'See the program' })).toHaveAttribute(
		'href',
		'/en/eur/programs/skills-program',
	);

	const bar = await announcement(page).boundingBox();
	const header = await page.getByRole('navigation').first().boundingBox();

	expect(bar?.y).toBe(0);
	expect(bar?.width).toBe(page.viewportSize()?.width);
	expect(header?.y).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0));
	await expectNoA11yViolations(page);

	await page.goto('/de/eur');

	await expect(page.getByRole('region', { name: 'Mitteilung' })).toContainText(ANNOUNCEMENT_TEXT);
});

test('website announcement: shows two lines of text at most on a phone', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 800 });
	await page.goto('/en/eur');

	const text = await announcement(page)
		.getByRole('paragraph')
		.evaluate((element) => ({
			lines: element.clientHeight / parseFloat(getComputedStyle(element).lineHeight),
			isCutOff: element.scrollHeight > element.clientHeight,
		}));

	expect(Math.round(text.lines)).toBe(2);
	expect(text.isCutOff).toBe(true);

	const bar = await announcement(page).boundingBox();
	const header = await page.getByRole('navigation').first().boundingBox();

	expect(header?.y).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0));
	await expectNoA11yViolations(page);
});

test('website announcement: is not shown for another currency, on the login or in the portal', async ({ page }) => {
	for (const path of ['/en/chf', '/en/usd', '/en/eur/login', '/portal']) {
		await page.goto(path);

		await expect(page.getByRole('main')).toBeVisible();
		await expect(announcement(page)).toHaveCount(0);

		// Not in the markup the server sends either, so it cannot flash before the page is interactive
		const response = await page.request.get(path);

		expect(await response.text()).not.toContain('aria-label="Announcement"');
	}
});

test('website announcement: closing it survives a reload and sets no cookie', async ({ page, context }) => {
	await page.goto('/en/eur');
	await closeAnnouncement(page);

	await expect(announcement(page)).toHaveCount(0);

	await page.reload();

	// The script in the HTML hides it before the first paint, so the page does not jump when React takes over
	await expect(page.locator('html')).toHaveAttribute('data-announcement-hidden', '');
	await expect(page.getByRole('main')).toBeVisible();
	await expect(announcement(page)).toHaveCount(0);
	expect((await context.cookies()).filter(({ name }) => name.includes('announcement'))).toEqual([]);

	await page.goto('/de/eur');

	await expect(page.getByRole('main')).toBeVisible();
	await expect(page.getByRole('region', { name: 'Mitteilung' })).toHaveCount(0);
});

test('website announcement: the mark of an earlier one does not hide it', async ({ page }) => {
	await page.goto('/en/eur');

	await expect(announcement(page)).toBeVisible();

	// What the script leaves on a page loaded with an announcement that was closed or has ended. It stays when the
	// visitor moves on without a reload and gets the next announcement.
	await page.evaluate(() => document.documentElement.setAttribute('data-announcement-hidden', ''));

	await expect(announcement(page)).toBeVisible();
});

test('website announcement: without storage, closing it lasts until the page is reloaded', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get: () => {
				throw new DOMException('The operation is insecure.', 'SecurityError');
			},
		});
	});
	await page.goto('/en/eur');

	await expect(announcement(page)).toBeVisible();

	await closeAnnouncement(page);

	await expect(announcement(page)).toHaveCount(0);

	await page.reload();

	await expect(announcement(page)).toBeVisible();
});

test('website announcement: the page keeps its one h1, title and description', async ({ page }) => {
	await page.goto('/en/eur');

	await expect(announcement(page)).toBeVisible();
	await expect(page.locator('h1')).toHaveCount(1);
	await expect(announcement(page).getByRole('heading')).toHaveCount(0);
	await expect(announcement(page).getByRole('img')).toHaveCount(0);

	const head = await readHead(page);
	const structuredData = await page.locator('script[type="application/ld+json"]').allTextContents();

	expect(JSON.stringify([head, structuredData])).not.toContain(ANNOUNCEMENT_TEXT);

	await page.goto('/en/chf');

	await expect(page.locator('h1')).toHaveCount(1);
	expect(await readHead(page)).toEqual(head);
});

test('website announcement: its donate button opens the donation form above it', async ({ page }) => {
	await page.goto('/en/eur');
	await announcement(page).getByRole('button', { name: 'Donate now' }).click();

	await expect(page.getByRole('dialog')).toBeVisible();
	// The form covers the page: the announcement is out of reach while it is open
	await expect(announcement(page)).toHaveCount(0);
	await expectNoA11yViolations(page);
});
