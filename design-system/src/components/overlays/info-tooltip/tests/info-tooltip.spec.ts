import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/InfoTooltip', () => {
	storyTestsFor('/info-tooltip.stories.tsx');
});
