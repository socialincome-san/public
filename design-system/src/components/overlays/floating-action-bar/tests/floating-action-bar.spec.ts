import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/FloatingActionBar', () => {
	storyTestsFor('/floating-action-bar.stories.tsx');
});
