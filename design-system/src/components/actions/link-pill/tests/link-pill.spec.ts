import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/LinkPill', () => {
	storyTestsFor('/link-pill.stories.tsx');
});
