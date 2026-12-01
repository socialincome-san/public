import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/Popover', () => {
	storyTestsFor('/popover.stories.tsx');
});
