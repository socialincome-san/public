import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/SiteHeader', () => {
	storyTestsFor('/site-header.stories.tsx');
});
