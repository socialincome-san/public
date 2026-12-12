import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/PageIntro', () => {
	storyTestsFor('/page-intro.stories.tsx');
});
