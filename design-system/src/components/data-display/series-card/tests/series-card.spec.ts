import { expect, test } from '@playwright/test';
import { expectNoA11yViolations, openStory, storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Series Card', () => {
	storyTestsFor('/series-card.stories.tsx');

	test('opens one part at a time', async ({ page }) => {
		await openStory(page, 'data-display-series-card--default');
		const first = page.getByRole('button', { name: 'They’ll just spend it on booze' });
		const second = page.getByRole('button', { name: 'They’ll just stop working' });

		await second.click();

		await expect(second).toHaveAttribute('aria-expanded', 'true');
		await expect(first).toHaveAttribute('aria-expanded', 'false');
		await expect(page.getByRole('link', { name: 'Read article They’ll just stop working' })).toBeVisible();
		await expectNoA11yViolations(page);
	});
});
