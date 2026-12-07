import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/BlockWrapper', () => {
	storyTestsFor('/block-wrapper.stories.tsx');
});
