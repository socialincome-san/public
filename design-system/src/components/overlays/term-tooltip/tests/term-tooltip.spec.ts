import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/TermTooltip', () => {
	storyTestsFor('/term-tooltip.stories.tsx');
});
