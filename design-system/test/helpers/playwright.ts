import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

const storyEntries = (): StoryEntry[] => {
	if (cachedEntries) {
		return cachedEntries;
	}

	const file = join(process.cwd(), 'storybook-static', 'index.json');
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

export const storyImportPaths = () => [...new Set(storyEntries().map((entry) => entry.importPath))];

const loadStories = (fileName: string): StoryEntry[] => {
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

type A11yOptions = {
	/** Elements we do not control, e.g. a Radix focus proxy. */
	exclude?: string;
	/** axe rules a component still breaks. Each entry is a bug to fix, not a setting. */
	knownIssues?: string[];
};

/** Runs axe on the page as it is now, e.g. after opening a menu or dialog in a test. */
export const expectNoA11yViolations = async (page: Page, { exclude, knownIssues = [] }: A11yOptions = {}) => {
	// document-title: next/image with `preload` empties the title of Storybook's iframe; pages get theirs from the website.
	const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['document-title', ...knownIssues]);
	const { violations } = await (exclude ? builder.exclude(exclude) : builder).analyze();

	expect(violations, `Accessibility issues found in: ${page.url()}\n${JSON.stringify(violations, null, 2)}`).toEqual([]);
};

/**
 * One test per story of the file: no axe violations, and the story looks as in its screenshot
 * (`tests/__screenshots__/<story id>.png`).
 */
export const storyTestsFor = (fileName: string, { knownA11yIssues }: { knownA11yIssues?: string[] } = {}): void => {
	for (const story of loadStories(fileName)) {
		test(story.name, async ({ page }) => {
			await openStory(page, story.id);
			await expectNoA11yViolations(page, { knownIssues: knownA11yIssues });
			// The whole id, as some folders hold several story files (Foundations).
			const name = `${story.id}.png`;
			const root = page.locator('#storybook-root');
			// A story of only fixed elements (CookieBanner) leaves the root without a box.
			if (await root.isVisible()) {
				await expect(root).toHaveScreenshot(name);
			} else {
				await expect(page).toHaveScreenshot(name);
			}
		});
	}
};
