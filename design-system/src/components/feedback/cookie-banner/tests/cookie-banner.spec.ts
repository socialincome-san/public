import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/CookieBanner', () => {
	storyTestsFor('/cookie-banner.stories.tsx');
});
