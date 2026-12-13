import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/CtaBanner', () => {
	storyTestsFor('/cta-banner.stories.tsx');
});
