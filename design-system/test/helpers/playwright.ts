import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The package root, so the tests also run when Playwright is started from another directory
export const packageDir = join(import.meta.dirname, '..', '..');

type StoryEntry = {
	id: string;
	type: string;
	importPath: string;
	name: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const toStoryEntry = (value: unknown): StoryEntry | undefined => {
	if (
		!isRecord(value) ||
		typeof value.id !== 'string' ||
		typeof value.type !== 'string' ||
		typeof value.importPath !== 'string' ||
		typeof value.name !== 'string'
	) {
		return undefined;
	}

	return { id: value.id, type: value.type, importPath: value.importPath, name: value.name };
};

let cachedEntries: StoryEntry[] | undefined;

export const storyEntries = (): StoryEntry[] => {
	if (cachedEntries) {
		return cachedEntries;
	}

	const file = join(packageDir, 'storybook-static', 'index.json');
	if (!existsSync(file)) {
		throw new Error('Storybook is not built. Run `npm run test:e2e`, which builds it first.');
	}
	const payload: unknown = JSON.parse(readFileSync(file, 'utf8'));
	if (!isRecord(payload) || !isRecord(payload.entries)) {
		throw new Error('storybook-static/index.json is missing entries');
	}

	cachedEntries = Object.values(payload.entries)
		.map(toStoryEntry)
		.filter((entry): entry is StoryEntry => entry?.type === 'story');

	return cachedEntries;
};

export const loadStories = (fileName: string): StoryEntry[] => {
	const stories = storyEntries().filter((entry) => entry.importPath.endsWith(fileName));
	if (stories.length === 0) {
		throw new Error(`No stories found for file: ${fileName}`);
	}

	return stories;
};

// `a11y.manual` stops addon-a11y from running axe on render; that run collides with ours ("Axe is already running").
export const openStory = async (page: Page, storyId: string) => {
	// Third-party content (YouTube, World Bank embeds) changes on its own; the screenshots show the empty frame.
	await page.route(
		(url) => url.hostname !== 'localhost',
		(route) => route.abort(),
	);
	await page.goto(`/iframe.html?id=${storyId}&viewMode=story&globals=a11y.manual:!true`);
	await page.waitForFunction(() => (document.querySelector('#storybook-root')?.childElementCount ?? 0) > 0);
	// Text and images that load later change the size of the story, and so of its screenshot.
	await page.waitForLoadState('networkidle');
	await page.evaluate(async () => {
		await document.fonts.ready;
		// Only loaded ones: a lazy image out of view never loads, and its decode() never settles.
		const loaded = [...document.images].filter((image) => image.complete);
		await Promise.all(loaded.map((image) => image.decode().catch(() => undefined)));
	});
};

/**
 * Runs axe on the page as it is now, e.g. after opening a menu or dialog in a test.
 * `exclude` skips elements we do not control, e.g. a Radix focus proxy.
 */
export const expectNoA11yViolations = async (page: Page, { exclude }: { exclude?: string } = {}) => {
	// document-title: next/image with `preload` empties the title of Storybook's iframe; pages get theirs from the website.
	// An open Radix overlay hides the rest of the page (`data-aria-hidden`) and keeps focus inside, out of reach.
	// An overlay fades in as it opens or moves (CSS animations ignore reduced motion); halfway, its text fails contrast.
	// Infinite ones (spinners) and long demos (Foundations/Motion) do not hold the test up.
	// One look is not enough: a Radix Select closes when the window is resized, and its fade-out starts a frame or two later.
	await page.evaluate(
		() =>
			new Promise<void>((resolve) => {
				const deadline = performance.now() + 1000;
				let stillFrames = 0;
				const check = () => {
					const moving = document.getAnimations().some((animation) => animation.playState === 'running');
					stillFrames = moving ? 0 : stillFrames + 1;
					if (stillFrames >= 5 || performance.now() >= deadline) {
						resolve();
					} else {
						requestAnimationFrame(check);
					}
				};
				requestAnimationFrame(check);
			}),
	);
	const builder = new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa'])
		.disableRules(['document-title'])
		.exclude('[data-aria-hidden="true"]');
	const { violations } = await (exclude ? builder.exclude(exclude) : builder).analyze();

	expect(violations, `Accessibility issues found in: ${page.url()}\n${JSON.stringify(violations, null, 2)}`).toEqual([]);
};

/**
 * The story as it looks now. The page when it shows more than the root: an open Radix overlay is rendered at the end
 * of the body, outside the root's box, and a story of only fixed elements (CookieBanner) leaves the root without one.
 */
export const expectStoryScreenshot = async (page: Page, name: string) => {
	const root = page.locator('#storybook-root');
	const outsideRoot = await page.evaluate(() =>
		[...document.body.children].some((element) => {
			if (element.id === 'storybook-root' || element.id === 'storybook-docs') {
				return false;
			}
			const box = element.getBoundingClientRect();

			return element.checkVisibility() && box.width > 0 && box.height > 0;
		}),
	);

	if (!outsideRoot && (await root.isVisible())) {
		await expect(root).toHaveScreenshot(name);
	} else {
		await expect(page).toHaveScreenshot(name);
	}
};

const smallScreen = { width: 390, height: 844 };

/**
 * One test per story of the file: no axe violations, also on a small screen, and the story looks as in its screenshot
 * (`tests/__screenshots__/<story id>.png`).
 */
export const storyTestsFor = (fileName: string): void => {
	for (const story of loadStories(fileName)) {
		test(story.name, async ({ page }) => {
			await openStory(page, story.id);
			await expectNoA11yViolations(page);
			// The whole id, as some folders hold several story files (Foundations).
			await expectStoryScreenshot(page, `${story.id}.png`);
			// Markup only shown below a breakpoint (`lg:hidden`) is not rendered at the desktop size, so axe skips it there.
			await page.setViewportSize(smallScreen);
			await expectNoA11yViolations(page);
		});
	}
};
