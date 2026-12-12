import { expect, test } from '@playwright/test';
import {
	expectNoA11yViolations,
	expectStoryScreenshot,
	openStory,
	storyTestsFor,
} from '../../../../../test/helpers/playwright';

test.describe('Data Display/SdgBadge', () => {
	storyTestsFor('/sdg-badge.stories.tsx');

	test('With Tooltips (open)', async ({ page }) => {
		await openStory(page, 'data-display-sdgbadge--with-tooltips');
		await page.getByRole('img', { name: 'Goal 8' }).hover();
		await expect(page.getByRole('tooltip')).toHaveText('Goal 8');
		await expectNoA11yViolations(page);
		await expectStoryScreenshot(page, 'data-display-sdgbadge--with-tooltips-open.png');
	});
});
