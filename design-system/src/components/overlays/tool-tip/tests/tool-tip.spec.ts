import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/Tooltip', () => {
	storyTestsFor('/tool-tip.stories.tsx');
});
