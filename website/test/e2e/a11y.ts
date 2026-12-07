import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Runs axe (WCAG 2 A and AA) on the page as it is now. */
export const expectNoA11yViolations = async (page: Page) => {
	// Text halfway through a fade-in fails contrast. Infinite animations (spinners) must not hold the test up.
	await page.evaluate(() =>
		Promise.race([
			Promise.all(
				document
					.getAnimations()
					.filter((animation) => animation.playState === 'running')
					.map((animation) => animation.finished.catch(() => undefined)),
			),
			new Promise((resolve) => setTimeout(resolve, 1000)),
		]),
	);
	// An open Radix overlay hides the rest of the page (`data-aria-hidden`), out of reach anyway
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa'])
		.exclude('[data-aria-hidden="true"]')
		.analyze();

	expect(
		violations.map(({ id, help, nodes }) => ({ id, help, targets: nodes.map(({ target }) => target.join(' ')) })),
		`Accessibility issues on ${page.url()}`,
	).toEqual([]);
};
