import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteFooter', () => {
	storyTestsFor('/site-footer.stories.tsx');
});
